from django.contrib import admin

from .models import Project, Task


class TaskInline(admin.TabularInline):
    model = Task
    extra = 0
    fields = ('title', 'assignee', 'priority', 'due_date', 'is_complete')
    show_change_link = True


@admin.register(Project)
class ProjectAdmin(admin.ModelAdmin):
    list_display = ('name', 'status', 'task_count', 'created_at', 'updated_at')
    list_filter = ('status', 'created_at')
    search_fields = ('name', 'description')
    date_hierarchy = 'created_at'
    ordering = ('-created_at',)
    readonly_fields = ('created_at', 'updated_at')
    inlines = (TaskInline,)

    @admin.display(description='Tasks')
    def task_count(self, obj):
        return obj.tasks.count()


@admin.register(Task)
class TaskAdmin(admin.ModelAdmin):
    list_display = (
        'title',
        'project',
        'assignee',
        'priority',
        'due_date',
        'is_complete',
    )
    list_filter = ('is_complete', 'priority', 'due_date', 'project')
    search_fields = ('title', 'assignee')
    list_editable = ('is_complete', 'priority')
    date_hierarchy = 'due_date'
    autocomplete_fields = ('project',)
    readonly_fields = ('created_at', 'updated_at')
