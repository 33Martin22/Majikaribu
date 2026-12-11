from django.contrib import admin

from .models import Schedule, ScheduleItem


class ItemInline(admin.TabularInline):
    model = ScheduleItem
    extra = 0


@admin.register(Schedule)
class ScheduleAdmin(admin.ModelAdmin):
    list_display = ["customer", "shop", "frequency", "time_slot", "is_active", "start_date"]
    list_filter = ["frequency", "is_active"]
    inlines = [ItemInline]
