from django.db.models import Count, Q
from drf_spectacular.utils import extend_schema
from rest_framework import viewsets
from rest_framework.decorators import action
from rest_framework.generics import get_object_or_404
from rest_framework.response import Response

from .filters import ProjectFilter, TaskFilter
from .models import Project, Task
from .serializers import (
    ProjectSerializer,
    ProjectSummarySerializer,
    TaskSerializer,
)


class ProjectViewSet(viewsets.ModelViewSet):
    """Full CRUD for projects, plus a `summary` custom action."""

    # annotate task_count and completed_task_count so the list/detail endpoints
    # serialize both in a single query instead of firing a COUNT(*) per row
    # (N+1) via the serializer. completed_task_count lets the frontend render
    # progress bars straight from the list payload — no per-row summary request.
    queryset = Project.objects.annotate(
        task_count=Count('tasks'),
        completed_task_count=Count('tasks', filter=Q(tasks__is_complete=True)),
    )
    serializer_class = ProjectSerializer
    filterset_class = ProjectFilter
    ordering_fields = ['name', 'status', 'created_at', 'updated_at']
    ordering = ['-created_at']
    search_fields = ['name', 'description']

    @extend_schema(responses=ProjectSummarySerializer)
    @action(detail=True, methods=['get'])
    def summary(self, request, pk=None):
        """GET /api/projects/{id}/summary/

        Returns the project name, total task count, and completed task count.
        Counts are computed in a single aggregate query (no per-task round trips).
        """
        project = get_object_or_404(
            Project.objects.annotate(
                total_tasks=Count('tasks'),
                completed_tasks=Count('tasks', filter=Q(tasks__is_complete=True)),
            ),
            pk=pk,
        )

        serializer = ProjectSummarySerializer(
            {
                'id': project.id,
                'name': project.name,
                'total_tasks': project.total_tasks,
                'completed_tasks': project.completed_tasks,
            }
        )
        return Response(serializer.data)


class TaskViewSet(viewsets.ModelViewSet):
    """Full CRUD for tasks.

    Filtering (query params): ?project=<id>&priority=<p>&is_complete=<bool>
    Ordering (query param):   ?ordering=due_date | -priority | created_at ...
    """

    # select_related('project') collapses the N+1 that would otherwise fire
    # when the serializer reads `project.name` for every row in the page.
    queryset = Task.objects.select_related('project').all()
    serializer_class = TaskSerializer
    filterset_class = TaskFilter
    ordering_fields = ['due_date', 'priority', 'is_complete', 'created_at', 'title']
    ordering = ['is_complete', 'due_date']
    search_fields = ['title', 'assignee']
