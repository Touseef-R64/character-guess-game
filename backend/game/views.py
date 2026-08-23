from django.shortcuts import get_object_or_404
from rest_framework.decorators import api_view
from rest_framework.response import Response
from rest_framework import status

from .models import Category, Item, Player, Room, Tag
from .serializers import (
    CategorySerializer, CreateRoomSerializer, ItemSerializer,
    JoinRoomSerializer, RoomSerializer, TagSerializer,
)


@api_view(["GET", "POST"])
def categories_list_create(request):
    if request.method == "GET":
        return Response(CategorySerializer(Category.objects.all(), many=True).data)
    serializer = CategorySerializer(data=request.data)
    serializer.is_valid(raise_exception=True)
    category = serializer.save()
    return Response(CategorySerializer(category).data, status=status.HTTP_201_CREATED)


@api_view(["GET"])
def list_tags(request):
    return Response(TagSerializer(Tag.objects.all(), many=True).data)


@api_view(["GET", "POST"])
def items_list_create(request):
    if request.method == "GET":
        qs = Item.objects.select_related("category").prefetch_related("tags").order_by("category__name", "text")
        category_id = request.query_params.get("category")
        if category_id:
            qs = qs.filter(category_id=category_id)
        search = request.query_params.get("search")
        if search:
            qs = qs.filter(text__icontains=search)
        return Response(ItemSerializer(qs, many=True).data)
    serializer = ItemSerializer(data=request.data)
    serializer.is_valid(raise_exception=True)
    item = serializer.save()
    return Response(ItemSerializer(item).data, status=status.HTTP_201_CREATED)


@api_view(["GET", "PATCH", "PUT", "DELETE"])
def item_detail(request, item_id):
    item = get_object_or_404(Item.objects.select_related("category").prefetch_related("tags"), id=item_id)
    if request.method == "GET":
        return Response(ItemSerializer(item).data)
    if request.method == "DELETE":
        item.delete()
        return Response(status=status.HTTP_204_NO_CONTENT)
    partial = request.method == "PATCH"
    serializer = ItemSerializer(item, data=request.data, partial=partial)
    serializer.is_valid(raise_exception=True)
    item = serializer.save()
    return Response(ItemSerializer(item).data)


@api_view(["POST"])
def create_room(request):
    serializer = CreateRoomSerializer(data=request.data)
    serializer.is_valid(raise_exception=True)
    data = serializer.validated_data
    room = Room.objects.create(
        name=data.get("room_name") or "",
        game_mode=data["game_mode"],
        answer_char_limit=data["answer_char_limit"],
        max_players=data["max_players"],
        max_rounds=data["max_rounds"],
        hint_tag_limit=data["hint_tag_limit"],
        show_mask=data["show_mask"],
    )
    category_ids = data.get("category_ids") or []
    room.categories.set(Category.objects.filter(id__in=category_ids) if category_ids else Category.objects.all())
    host = Player.objects.create(room=room, name=data["host_name"], is_host=True)
    return Response(
        {"room": RoomSerializer(room).data, "player": {"id": str(host.id), "name": host.name, "is_host": True}},
        status=status.HTTP_201_CREATED,
    )


@api_view(["POST"])
def join_room(request, code):
    room = get_object_or_404(Room, code=code.upper())
    serializer = JoinRoomSerializer(data=request.data)
    serializer.is_valid(raise_exception=True)
    if room.status != Room.STATUS_LOBBY:
        return Response({"detail": "This game has already started."}, status=400)
    if room.players.filter(connected=True).count() >= room.max_players:
        return Response({"detail": "Room is full."}, status=400)
    player = Player.objects.create(room=room, name=serializer.validated_data["player_name"])
    return Response(
        {"room": RoomSerializer(room).data, "player": {"id": str(player.id), "name": player.name, "is_host": False}},
        status=status.HTTP_201_CREATED,
    )


@api_view(["GET"])
def room_detail(request, code):
    return Response(RoomSerializer(get_object_or_404(Room, code=code.upper())).data)