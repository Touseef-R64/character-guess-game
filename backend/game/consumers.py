import json
from urllib.parse import parse_qs

from channels.db import database_sync_to_async
from channels.generic.websocket import AsyncWebsocketConsumer

from .game_logic import assign_items_for_round, serialize_room_state
from .models import Answer, Guess, Player, Question, Room

FIXED_OPTIONS = {"yes", "no", "maybe", "not sure", "sometimes", "mostly"}


class RoomConsumer(AsyncWebsocketConsumer):
    async def connect(self):
        self.room_code = self.scope["url_route"]["kwargs"]["code"].upper()
        self.group_name = f"room_{self.room_code}"

        qs = parse_qs(self.scope["query_string"].decode())
        player_id = qs.get("player_id", [None])[0]

        self.player = await self._get_player(self.room_code, player_id)
        if self.player is None:
            await self.close(code=4001)
            return

        await self.channel_layer.group_add(self.group_name, self.channel_name)
        await self.accept()
        await self._set_connected(True)
        await self.broadcast_state()

    async def disconnect(self, close_code):
        if getattr(self, "player", None):
            await self._set_connected(False)
            room = await self._get_room()
            # If the turn was on the player who just left, don't strand it —
            # advance now instead of waiting for a guess that will never come.
            current = await database_sync_to_async(room.current_player)()
            if current and current.id == self.player.id:
                await database_sync_to_async(room.advance_turn)()
            await self.channel_layer.group_discard(self.group_name, self.channel_name)
            await self.broadcast_state()

    async def receive(self, text_data):
        try:
            payload = json.loads(text_data)
        except (TypeError, ValueError):
            return

        action = payload.get("action")
        handler = {
            "sync": self.handle_sync,
            "start_game": self.handle_start_game,
            "new_round": self.handle_new_round,
            "ask_question": self.handle_ask_question,
            "submit_answer": self.handle_submit_answer,
            "submit_guess": self.handle_submit_guess,
            "next_turn": self.handle_next_turn,
            "end_game": self.handle_end_game,
        }.get(action)

        if handler is None:
            await self.send_error(f"Unknown action: {action}")
            return

        try:
            await handler(payload)
        except PermissionError as exc:
            await self.send_error(str(exc) or "Not allowed.")
        except ValueError as exc:
            await self.send_error(str(exc) or "Invalid request.")

    # ---- action handlers -------------------------------------------------

    async def handle_sync(self, payload):
        await self.broadcast_state()

    async def handle_start_game(self, payload):
        room = await self._get_room()
        if not self.player.is_host:
            raise PermissionError("Only the host can start the game.")
        if room.status != Room.STATUS_LOBBY:
            raise ValueError("Game already started.")
        if room.players.count() < 2:
            raise ValueError("Need at least 2 players to start.")
        await self._start_round(room, next_round=1)
        await self.broadcast_state()

    async def handle_new_round(self, payload):
        room = await self._get_room()
        if not self.player.is_host:
            raise PermissionError("Only the host can start a new round.")
        if room.status == Room.STATUS_FINISHED:
            # "Play Again" from a finished room always restarts a fresh game.
            next_round = 1
        else:
            if not room.has_rounds_remaining():
                raise ValueError(
                    f"Round {room.round_number} of {room.max_rounds} was the last one — end the game to see final scores."
                )
            next_round = room.round_number + 1
        await self._start_round(room, next_round=next_round)
        await self.broadcast_state()

    async def handle_ask_question(self, payload):
        room = await self._get_room()
        text = (payload.get("text") or "").strip()
        if not text:
            raise ValueError("Question can't be empty.")
        if room.status != Room.STATUS_IN_PROGRESS:
            raise ValueError("Game isn't in progress.")
        current = await database_sync_to_async(room.current_player)()
        if current is None or current.id != self.player.id:
            raise PermissionError("It's not your turn to ask.")
        already_asked = await self._has_asked_this_turn(room, current)
        if already_asked:
            raise ValueError("You've already asked your question this turn — submit your guess to end your turn.")
        await self._create_question(room, text)
        await self.broadcast_state()

    async def handle_submit_answer(self, payload):
        room = await self._get_room()
        question_id = payload.get("question_id")
        text = (payload.get("text") or "").strip()
        if not text:
            raise ValueError("Answer can't be empty.")
        if room.game_mode == Room.MODE_FIXED and text.lower() not in FIXED_OPTIONS:
            raise ValueError("Please choose one of the provided answer options.")
        if room.game_mode == Room.MODE_CUSTOM and len(text) > room.answer_char_limit:
            raise ValueError(f"Answer must be {room.answer_char_limit} characters or fewer.")
        await self._create_answer(room, question_id, text)
        await self.broadcast_state()

    async def handle_submit_guess(self, payload):
        room = await self._get_room()
        text = (payload.get("text") or "").strip()
        if not text:
            raise ValueError("Guess can't be empty.")
        if room.status != Room.STATUS_IN_PROGRESS:
            raise ValueError("Game isn't in progress.")
        current = await database_sync_to_async(room.current_player)()
        if current is None or current.id != self.player.id:
            raise PermissionError("You can only guess on your turn.")
        already_asked = await self._has_asked_this_turn(room, current)
        if not already_asked:
            raise ValueError("Ask your question first, then you can guess.")
        await self._create_guess(room, text)
        # Guessing ends your turn — right or wrong.
        await database_sync_to_async(room.advance_turn)()
        await self.broadcast_state()

    async def handle_next_turn(self, payload):
        room = await self._get_room()
        current = await database_sync_to_async(room.current_player)()
        if not (self.player.is_host or (current and current.id == self.player.id)):
            raise PermissionError("Only the host or current player can pass the turn.")
        await database_sync_to_async(room.advance_turn)()
        await self.broadcast_state()

    async def handle_end_game(self, payload):
        room = await self._get_room()
        if not self.player.is_host:
            raise PermissionError("Only the host can end the game.")
        room.status = Room.STATUS_FINISHED
        await database_sync_to_async(room.save)(update_fields=["status"])
        await self.broadcast_state()

    # ---- broadcasting ------------------------------------------------------

    async def broadcast_state(self):
        # Tell every connected consumer in the group to resend their own
        # personalized state (so each player's secret item stays hidden).
        await self.channel_layer.group_send(self.group_name, {"type": "state_ping"})

    async def state_ping(self, event):
        room = await self._get_room()
        state = await database_sync_to_async(serialize_room_state)(room, self.player)
        await self.send(text_data=json.dumps(state))

    async def send_error(self, message):
        await self.send(text_data=json.dumps({"type": "error", "message": message}))

    # ---- db helpers ---------------------------------------------------------

    @database_sync_to_async
    def _get_player(self, room_code, player_id):
        if not player_id:
            return None
        try:
            return Player.objects.select_related("room").get(id=player_id, room__code=room_code)
        except (Player.DoesNotExist, ValueError):
            return None

    @database_sync_to_async
    def _get_room(self):
        return Room.objects.prefetch_related("players", "categories").get(code=self.room_code)

    @database_sync_to_async
    def _set_connected(self, value):
        self.player.connected = value
        self.player.save(update_fields=["connected"])

    @database_sync_to_async
    def _start_round(self, room, next_round):
        room.status = Room.STATUS_IN_PROGRESS
        room.round_number = next_round
        room.current_turn_index = 0
        room.turn_number = 1
        room.save(update_fields=["status", "round_number", "current_turn_index", "turn_number"])
        room.players.update(has_guessed_correctly=False)
        assign_items_for_round(room, next_round)

    @database_sync_to_async
    def _create_question(self, room, text):
        Question.objects.create(
            room=room,
            round_number=room.round_number,
            turn_number=room.turn_number,
            asking_player=self.player,
            text=text,
        )

    def _has_asked_this_turn_sync(self, room, current_player):
        return Question.objects.filter(
            room=room,
            round_number=room.round_number,
            turn_number=room.turn_number,
            asking_player=current_player,
        ).exists()

    @database_sync_to_async
    def _has_asked_this_turn(self, room, current_player):
        return self._has_asked_this_turn_sync(room, current_player)

    @database_sync_to_async
    def _create_answer(self, room, question_id, text):
        try:
            question = Question.objects.get(id=question_id, room=room, round_number=room.round_number)
        except Question.DoesNotExist:
            raise ValueError("That question no longer exists.")
        if question.asking_player_id == self.player.id:
            raise ValueError("You can't answer your own question.")
        if question.turn_number != room.turn_number:
            raise ValueError("That question's turn has already ended.")
        Answer.objects.update_or_create(
            question=question,
            answering_player=self.player,
            defaults={"text": text},
        )

    @database_sync_to_async
    def _create_guess(self, room, text):
        from .models import Assignment

        try:
            assignment = Assignment.objects.select_related("item").get(
                room=room, player=self.player, round_number=room.round_number
            )
        except Assignment.DoesNotExist:
            raise ValueError("No active round to guess in.")

        correct = text.strip().lower() == assignment.item.text.strip().lower()
        Guess.objects.create(
            room=room,
            round_number=room.round_number,
            player=self.player,
            text=text,
            correct=correct,
        )
        if correct:
            self.player.has_guessed_correctly = True
            self.player.score += 10
            self.player.save(update_fields=["has_guessed_correctly", "score"])