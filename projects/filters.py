import django_filters

from .models import Task


class TaskFilter(django_filters.FilterSet):
    """Query-parameter filtering for the Task list endpoint.

    Supports:
        ?project=<id>
        ?priority=low|medium|high|urgent
        ?is_complete=true|false
    """

    class Meta:
        model = Task
        fields = {
            'project': ['exact'],
            'priority': ['exact'],
            'is_complete': ['exact'],
        }
