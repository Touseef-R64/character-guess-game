import json
from pathlib import Path
from urllib.parse import quote_plus

from django.apps import apps
from django.core.management.base import BaseCommand, CommandError

from game.models import Category, Item, Tag
from game.utils import placeholder_image_url

DEFAULT_FIXTURE_PATH = Path(apps.get_app_config("game").path) / "fixtures" / "seed_data.json"



class Command(BaseCommand):
    help = "Load categories, items, images, and hint tags from a JSON data file into the database."

    def add_arguments(self, parser):
        parser.add_argument(
            "--file",
            type=str,
            default=None,
            help=f"Path to the seed JSON file (default: {DEFAULT_FIXTURE_PATH})",
        )

    def handle(self, *args, **options):
        fixture_path = Path(options["file"]) if options["file"] else DEFAULT_FIXTURE_PATH

        if not fixture_path.exists():
            raise CommandError(f"Seed data file not found: {fixture_path}")

        with open(fixture_path, "r", encoding="utf-8") as f:
            data = json.load(f)

        created_categories = 0
        created_items = 0
        created_tags = 0
        tag_cache = {}

        def get_tag(name):
            nonlocal created_tags
            if name not in tag_cache:
                tag, was_created = Tag.objects.get_or_create(name=name)
                tag_cache[name] = tag
                if was_created:
                    created_tags += 1
            return tag_cache[name]

        for cat in data["categories"]:
            category, was_created = Category.objects.get_or_create(
                name=cat["name"], defaults={"icon": cat.get("icon", "🎭")}
            )
            if was_created:
                created_categories += 1

            base_tags = set(cat.get("base_tags", []))
            color = cat.get("color", "64748b")

            for item_data in cat["items"]:
                text = item_data["text"]
                item, item_created = Item.objects.get_or_create(
                    category=category,
                    text=text,
                    defaults={"image_url": placeholder_image_url(text, color)},
                )
                if item_created:
                    created_items += 1
                elif not item.image_url:
                    item.image_url = placeholder_image_url(text, color)
                    item.save(update_fields=["image_url"])

                tag_names = base_tags | set(item_data.get("tags", []))
                item.tags.set([get_tag(name) for name in tag_names])

        self.stdout.write(self.style.SUCCESS(
            f"Seed complete: {created_categories} new categories, "
            f"{created_items} new items, {created_tags} new tags "
            f"(source: {fixture_path})"
        ))