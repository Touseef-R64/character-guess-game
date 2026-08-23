import random
import string
import uuid

from django.db import models
from django.utils import timezone


def generate_room_code():
    """Generate a short, human-friendly room code, e.g. 'BXQK3'."""
    alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"  # no ambiguous chars
    for _ in range(20):
        code = "".join(random.choices(alphabet, k=5))
        if not Room.objects.filter(code=code).exists():
            return code
    return "".join(random.choices(alphabet, k=8))


class Category(models.Model):
    """A pool category, e.g. 'Movie Characters', 'Famous Places', 'Historical Events'."""

    name = models.CharField(max_length=100, unique=True)
    description = models.CharField(max_length=255, blank=True)
    icon = models.CharField(max_length=10, blank=True, default="🎭")

    class Meta:
        verbose_name_plural = "categories"
        ordering = ["name"]

    def __str__(self):
        return self.name


class Tag(models.Model):
    """A cross-cutting label items can share regardless of category, e.g.
    'Historical', 'Fictional', 'Man-made'. Used to give a hint about a
    player's own hidden item even when items come from different pools."""

    name = models.CharField(max_length=50, unique=True)

    class Meta:
        ordering = ["name"]

    def __str__(self):
        return self.name


class Item(models.Model):
    """A single guessable entry within a category, e.g. 'Albert Einstein'."""

    category = models.ForeignKey(Category, related_name="items", on_delete=models.CASCADE)
    text = models.CharField(max_length=150)
    hint = models.CharField(max_length=255, blank=True)
    image_url = models.URLField(max_length=500, blank=True, default="")
    tags = models.ManyToManyField(Tag, related_name="items", blank=True)

    class Meta:
        unique_together = ("category", "text")
        ordering = ["text"]

    def __str__(self):
        return f"{self.text} ({self.category.name})"


class Room(models.Model):
    MODE_FIXED = "fixed"        # yes/no/maybe style answers
    MODE_CUSTOM = "custom"      # free-text answers with a char limit
    MODE_CHOICES = [
        (MODE_FIXED, "Fixed answers (Yes/No/Maybe...)"),
        (MODE_CUSTOM, "Custom written answers"),
    ]

    STATUS_LOBBY = "lobby"
    STATUS_IN_PROGRESS = "in_progress"
    STATUS_FINISHED = "finished"
    STATUS_CHOICES = [
        (STATUS_LOBBY, "Lobby"),
        (STATUS_IN_PROGRESS, "In progress"),
        (STATUS_FINISHED, "Finished"),
    ]

    code = models.CharField(max_length=8, unique=True, default=generate_room_code)
    name = models.CharField(max_length=100, blank=True, default="")
    game_mode = models.CharField(max_length=10, choices=MODE_CHOICES, default=MODE_FIXED)
    categories = models.ManyToManyField(Category, related_name="rooms", blank=True)
    answer_char_limit = models.PositiveIntegerField(default=80)
    max_players = models.PositiveIntegerField(default=8)
    max_rounds = models.PositiveIntegerField(default=3)
    hint_tag_limit = models.PositiveIntegerField(default=2)
    show_mask = models.BooleanField(default=True)
    status = models.CharField(max_length=15, choices=STATUS_CHOICES, default=STATUS_LOBBY)
    current_turn_index = models.PositiveIntegerField(default=0)
    turn_number = models.PositiveIntegerField(default=0)
    round_number = models.PositiveIntegerField(default=0)
    created_at = models.DateTimeField(default=timezone.now)

    def __str__(self):
        return f"Room {self.code}"

    @property
    def fixed_answer_options(self):
        return ["Yes", "No", "Maybe", "Not sure", "Sometimes", "Mostly"]

    def active_players(self):
        return self.players.filter(connected=True).order_by("joined_at")

    def current_player(self):
        players = list(self.players.order_by("joined_at"))
        if not players:
            return None
        idx = self.current_turn_index % len(players)
        return players[idx]

    def advance_turn(self):
        players = list(self.players.order_by("joined_at"))
        if not players:
            return None
        self.current_turn_index = (self.current_turn_index + 1) % len(players)
        self.turn_number += 1
        self.save(update_fields=["current_turn_index", "turn_number"])
        return self.current_player()

    def has_rounds_remaining(self):
        return self.round_number < self.max_rounds


class Player(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    room = models.ForeignKey(Room, related_name="players", on_delete=models.CASCADE)
    name = models.CharField(max_length=40)
    is_host = models.BooleanField(default=False)
    connected = models.BooleanField(default=True)
    score = models.IntegerField(default=0)
    has_guessed_correctly = models.BooleanField(default=False)
    joined_at = models.DateTimeField(default=timezone.now)

    class Meta:
        ordering = ["joined_at"]

    def __str__(self):
        return f"{self.name} ({self.room.code})"


class Assignment(models.Model):
    """The secret item assigned to a player for a given round.
    The player themself should never be shown this via the API/consumer logic."""

    room = models.ForeignKey(Room, related_name="assignments", on_delete=models.CASCADE)
    player = models.ForeignKey(Player, related_name="assignments", on_delete=models.CASCADE)
    item = models.ForeignKey(Item, on_delete=models.CASCADE)
    round_number = models.PositiveIntegerField()

    class Meta:
        unique_together = ("room", "player", "round_number")


class Question(models.Model):
    room = models.ForeignKey(Room, related_name="questions", on_delete=models.CASCADE)
    round_number = models.PositiveIntegerField()
    turn_number = models.PositiveIntegerField(default=0)
    asking_player = models.ForeignKey(Player, related_name="questions_asked", on_delete=models.CASCADE)
    text = models.CharField(max_length=300)
    created_at = models.DateTimeField(default=timezone.now)

    class Meta:
        ordering = ["created_at"]


class Answer(models.Model):
    question = models.ForeignKey(Question, related_name="answers", on_delete=models.CASCADE)
    answering_player = models.ForeignKey(Player, related_name="answers_given", on_delete=models.CASCADE)
    text = models.CharField(max_length=300)
    created_at = models.DateTimeField(default=timezone.now)

    class Meta:
        unique_together = ("question", "answering_player")


class Guess(models.Model):
    room = models.ForeignKey(Room, related_name="guesses", on_delete=models.CASCADE)
    round_number = models.PositiveIntegerField()
    player = models.ForeignKey(Player, related_name="guesses", on_delete=models.CASCADE)
    text = models.CharField(max_length=150)
    correct = models.BooleanField(default=False)
    created_at = models.DateTimeField(default=timezone.now)

    class Meta:
        ordering = ["created_at"]