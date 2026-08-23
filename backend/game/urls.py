from django.urls import path
from . import views

urlpatterns = [
    path("categories/", views.categories_list_create, name="categories_list_create"),
    path("tags/", views.list_tags, name="list_tags"),
    path("items/", views.items_list_create, name="items_list_create"),
    path("items/<int:item_id>/", views.item_detail, name="item_detail"),
    path("rooms/", views.create_room, name="create_room"),
    path("rooms/<str:code>/", views.room_detail, name="room_detail"),
    path("rooms/<str:code>/join/", views.join_room, name="join_room"),
]