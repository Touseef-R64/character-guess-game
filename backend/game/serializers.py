from rest_framework import serializers

from .models import Category, Item, Player, Room, Tag
from .utils import color_for_category, placeholder_image_url


class TagSerializer(serializers.ModelSerializer):
    class Meta:
        model = Tag
        fields = ["id", "name"]


class CategorySerializer(serializers.ModelSerializer):
    item_count = serializers.IntegerField(source="items.count", read_only=True)

    class Meta:
        model = Category
        fields = ["id", "name", "description", "icon", "item_count"]


class ItemSerializer(serializers.ModelSerializer):
    category = CategorySerializer(read_only=True)
    category_id = serializers.PrimaryKeyRelatedField(
        queryset=Category.objects.all(), source="category", write_only=True
    )
    tags = TagSerializer(many=True, read_only=True)
    tag_names = serializers.ListField(
        child=serializers.CharField(max_length=50, allow_blank=False),
        write_only=True,
        required=False,
        default=list,
    )

    class Meta:
        model = Item
        fields = ["id", "text", "hint", "image_url", "category", "category_id", "tags", "tag_names"]
        extra_kwargs = {"image_url": {"required": False, "allow_blank": True}}

    def create(self, validated_data):
        tag_names = validated_data.pop("tag_names", [])
        if not validated_data.get("image_url"):
            category = validated_data["category"]
            validated_data["image_url"] = placeholder_image_url(
                validated_data["text"], color_for_category(category.name)
            )
        item = Item.objects.create(**validated_data)
        self._set_tags(item, tag_names)
        return item

    def update(self, instance, validated_data):
        tag_names = validated_data.pop("tag_names", None)
        for attr, value in validated_data.items():
            setattr(instance, attr, value)
        instance.save()
        if tag_names is not None:
            self._set_tags(instance, tag_names)
        return instance

    @staticmethod
    def _set_tags(item, tag_names):
        tags = []
        for raw_name in tag_names:
            name = raw_name.strip()
            if not name:
                continue
            tag, _ = Tag.objects.get_or_create(name=name)
            tags.append(tag)
        item.tags.set(tags)


class PlayerSerializer(serializers.ModelSerializer):
    class Meta:
        model = Player
        fields = ["id", "name", "is_host", "connected", "score"]


class RoomSerializer(serializers.ModelSerializer):
    categories = CategorySerializer(many=True, read_only=True)
    players = PlayerSerializer(many=True, read_only=True)

    class Meta:
        model = Room
        fields = [
            "code", "name", "game_mode", "answer_char_limit", "max_players",
            "max_rounds", "hint_tag_limit", "show_mask", "status",
            "categories", "players", "created_at",
        ]


class CreateRoomSerializer(serializers.Serializer):
    room_name = serializers.CharField(max_length=100, required=False, allow_blank=True)
    host_name = serializers.CharField(max_length=40)
    game_mode = serializers.ChoiceField(choices=[Room.MODE_FIXED, Room.MODE_CUSTOM], default=Room.MODE_FIXED)
    answer_char_limit = serializers.IntegerField(min_value=5, max_value=500, default=80)
    max_players = serializers.IntegerField(min_value=2, max_value=20, default=8)
    max_rounds = serializers.IntegerField(min_value=1, max_value=20, default=3)
    hint_tag_limit = serializers.IntegerField(min_value=0, max_value=6, default=2)
    show_mask = serializers.BooleanField(default=True)
    category_ids = serializers.ListField(child=serializers.IntegerField(), required=False, default=list)


class JoinRoomSerializer(serializers.Serializer):
    player_name = serializers.CharField(max_length=40)