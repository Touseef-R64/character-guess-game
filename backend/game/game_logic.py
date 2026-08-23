"""Pure-ish helper functions that build the JSON state sent to clients
and perform game actions (assigning items, checking guesses, etc).
Kept separate from consumers.py so the logic is easy to test/reuse.
"""
import random

from .models import Assignment, Item, Question, Room
import re

_BLANKABLE_CHAR_RE = re.compile(r"[A-Za-z0-9]")

def mask_text(text: str) -> str:
    """'Albert Einstein' -> '______ ________' — blank per letter/digit,
    spaces and punctuation stay visible."""
    return _BLANKABLE_CHAR_RE.sub("_", text)

def assign_items_for_round(room: Room, round_number: int):
    """Give every connected player a random item from the room's chosen
    categories. A player can never receive an item that duplicates another
    active assignment in the same round (keeps things fair/unique)."""
    players = list(room.players.filter(connected=True))
    if not players:
        return []

    pool = list(Item.objects.filter(category__in=room.categories.all()))
    if not pool:
        # fall back to every item in the DB if the room has no categories set
        pool = list(Item.objects.all())

    if len(pool) < len(players):
        # allow repeats if the pool is too small
        chosen = [random.choice(pool) for _ in players]
    else:
        chosen = random.sample(pool, len(players))

    Assignment.objects.filter(room=room, round_number=round_number).delete()
    assignments = []
    for player, item in zip(players, chosen):
        assignments.append(
            Assignment.objects.create(
                room=room, player=player, item=item, round_number=round_number
            )
        )
    return assignments


def serialize_room_state(room: Room, for_player=None):
    """Build the full room state. If for_player is given, that player's own
    assignment/item text is hidden (they should never see their own secret)."""
    players_data = []
    assignments = {
        a.player_id: a
         for a in Assignment.objects.filter(room=room, round_number=room.round_number)
        .select_related("item")
        .prefetch_related("item__tags")
    }

    current = room.current_player()

    for player in room.players.order_by("joined_at"):
        assignment = assignments.get(player.id)
        item_text = None
        item_image = None
        item_mask = None
        has_own_assignment = False
        hint_tags = []
        if assignment:
            # hide the item text from the player it belongs to
            item = assignment.item
            is_own = for_player is not None and player.id == for_player.id
            if not is_own:
                item_text = item.text
                item_image = item.image_url or None
            else:
                has_own_assignment = True
                if room.show_mask:
                    item_mask = mask_text(item.text)
                hint_tags = [t.name for t in item.tags.all()][: room.hint_tag_limit]
        players_data.append(
            {
                "id": str(player.id),
                "name": player.name,
                "is_host": player.is_host,
                "connected": player.connected,
                "score": player.score,
                "has_guessed_correctly": player.has_guessed_correctly,
                "assigned_item": item_text,
                "assigned_item_mask": item_mask,
                "assigned_item_image": item_image,
                "has_own_assignment": has_own_assignment,
                "hint_tags": hint_tags,
                "is_current_turn": current is not None and current.id == player.id,
            }
        )

    questions_data = []
    for q in room.questions.filter(round_number=room.round_number).select_related("asking_player").prefetch_related("answers__answering_player"):
        questions_data.append(
            {
                "id": q.id,
                "text": q.text,
                "asking_player_id": str(q.asking_player_id),
                "asking_player_name": q.asking_player.name,
                "is_current_turn_question": q.turn_number == room.turn_number,
                "answers": [
                    {
                        "player_id": str(a.answering_player_id),
                        "player_name": a.answering_player.name,
                        "text": a.text,
                    }
                    for a in q.answers.all()
                ],
            }
        )

    guesses_data = []
    for g in room.guesses.filter(round_number=room.round_number).select_related("player"):
        guesses_data.append(
            {
                "player_id": str(g.player_id),
                "player_name": g.player.name,
                "text": g.text,
                "correct": g.correct,
            }
        )

    current_player_has_asked = False
    if current is not None:
        current_player_has_asked = Question.objects.filter(
            room=room, round_number=room.round_number, turn_number=room.turn_number, asking_player=current
        ).exists()

    return {
        "type": "room_state",
        "room": {
            "code": room.code,
            "name": room.name,
            "game_mode": room.game_mode,
            "answer_char_limit": room.answer_char_limit,
            "status": room.status,
            "max_rounds": room.max_rounds,
            "hint_tag_limit": room.hint_tag_limit,
            "has_rounds_remaining": room.has_rounds_remaining(),
            "round_number": room.round_number,
            "show_mask": room.show_mask,
            "fixed_answer_options": room.fixed_answer_options,
            "categories": [c.name for c in room.categories.all()],
            "current_turn_player_id": str(current.id) if current else None,
            "current_player_has_asked": current_player_has_asked,
        },
        "players": players_data,
        "questions": questions_data,
        "guesses": guesses_data,
    }
