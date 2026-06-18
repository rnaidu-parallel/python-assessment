from rest_framework import serializers

from .models import Project, Task


class TaskSerializer(serializers.ModelSerializer):
    # Read-only convenience field; avoids an extra query when the queryset
    # uses select_related('project') (see ProjectViewSet/TaskViewSet).
    project_name = serializers.CharField(source='project.name', read_only=True)

    class Meta:
        model = Task
        fields = [
            'id',
            'title',
            'project',
            'project_name',
            'assignee',
            'priority',
            'due_date',
            'is_complete',
            'created_at',
            'updated_at',
        ]
        read_only_fields = ['created_at', 'updated_at']


class ProjectSerializer(serializers.ModelSerializer):
    task_count = serializers.SerializerMethodField()
    completed_task_count = serializers.SerializerMethodField()

    def get_task_count(self, obj):
        # Prefer the value annotated by ProjectViewSet (one query for the whole
        # page); fall back to a direct count when the instance isn't annotated,
        # e.g. the object returned straight after a create.
        annotated = getattr(obj, 'task_count', None)
        return annotated if annotated is not None else obj.tasks.count()

    def get_completed_task_count(self, obj):
        # Same annotation-preferring strategy as task_count, so the project list
        # can render completion (progress bars) without an extra request per row.
        annotated = getattr(obj, 'completed_task_count', None)
        return (
            annotated
            if annotated is not None
            else obj.tasks.filter(is_complete=True).count()
        )

    class Meta:
        model = Project
        fields = [
            'id',
            'name',
            'description',
            'status',
            'task_count',
            'completed_task_count',
            'created_at',
            'updated_at',
        ]
        read_only_fields = ['created_at', 'updated_at']


class ProjectSummarySerializer(serializers.Serializer):
    """Output shape for the /projects/{id}/summary/ custom action."""

    id = serializers.IntegerField()
    name = serializers.CharField()
    total_tasks = serializers.IntegerField()
    completed_tasks = serializers.IntegerField()
