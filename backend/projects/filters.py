import django_filters

from .models import Project, Task


class ProjectFilter(django_filters.FilterSet):
    """Query-parameter filtering for the Project list endpoint.

    Supports:
        ?status=planning|active|on_hold|completed|archived
    """

    class Meta:
        model = Project
        fields = {
            'status': ['exact'],
        }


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
