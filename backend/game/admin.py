from django.contrib import admin

from .models import Answer, Assignment, Category, Guess, Item, Player, Question, Room, Tag


class ItemInline(admin.TabularInline):
    model = Item
    extra = 1


@admin.register(Category)
class CategoryAdmin(admin.ModelAdmin):
    list_display = ("name", "icon")
    inlines = [ItemInline]


@admin.register(Tag)
class TagAdmin(admin.ModelAdmin):
    list_display = ("name",)
    search_fields = ("name",)


@admin.register(Item)
class ItemAdmin(admin.ModelAdmin):
    list_display = ("text", "category", "image_url")
    list_filter = ("category", "tags")
    search_fields = ("text",)
    filter_horizontal = ("tags",)


admin.site.register(Player)
admin.site.register(Assignment)
admin.site.register(Question)
admin.site.register(Answer)
admin.site.register(Guess)