import datetime

from django.urls import reverse
from rest_framework import status
from rest_framework.test import APITestCase

from .models import Project, Task


class ProjectModelTests(APITestCase):
    def test_str_and_defaults(self):
        project = Project.objects.create(name='Apollo')
        self.assertEqual(str(project), 'Apollo')
        self.assertEqual(project.status, Project.Status.PLANNING)
        self.assertIsNotNone(project.created_at)
        self.assertIsNotNone(project.updated_at)


class TaskModelTests(APITestCase):
    def test_str_defaults_and_cascade(self):
        project = Project.objects.create(name='Apollo')
        task = Task.objects.create(title='Launch', project=project)
        self.assertEqual(str(task), 'Launch')
        self.assertEqual(task.priority, Task.Priority.MEDIUM)
        self.assertFalse(task.is_complete)
        # related_name + cascade
        self.assertEqual(project.tasks.count(), 1)
        project.delete()
        self.assertEqual(Task.objects.count(), 0)


class ProjectAPITests(APITestCase):
    def setUp(self):
        self.list_url = reverse('project-list')

    def test_create_project(self):
        resp = self.client.post(
            self.list_url,
            {'name': 'Website', 'description': 'Q3', 'status': 'active'},
            format='json',
        )
        self.assertEqual(resp.status_code, status.HTTP_201_CREATED)
        self.assertEqual(Project.objects.count(), 1)
        self.assertEqual(resp.data['task_count'], 0)

    def test_list_retrieve_update_delete(self):
        project = Project.objects.create(name='Website', status='active')
        detail_url = reverse('project-detail', args=[project.id])

        # list is paginated
        resp = self.client.get(self.list_url)
        self.assertEqual(resp.status_code, status.HTTP_200_OK)
        self.assertEqual(resp.data['count'], 1)

        # retrieve
        resp = self.client.get(detail_url)
        self.assertEqual(resp.data['name'], 'Website')

        # patch
        resp = self.client.patch(detail_url, {'status': 'completed'}, format='json')
        self.assertEqual(resp.status_code, status.HTTP_200_OK)
        project.refresh_from_db()
        self.assertEqual(project.status, 'completed')

        # delete
        resp = self.client.delete(detail_url)
        self.assertEqual(resp.status_code, status.HTTP_204_NO_CONTENT)
        self.assertEqual(Project.objects.count(), 0)

    def test_task_count_annotation_in_serializer(self):
        project = Project.objects.create(name='Website')
        Task.objects.create(title='a', project=project)
        Task.objects.create(title='b', project=project)
        resp = self.client.get(reverse('project-detail', args=[project.id]))
        self.assertEqual(resp.data['task_count'], 2)

    def test_completed_task_count_in_serializer(self):
        project = Project.objects.create(name='Website')
        Task.objects.create(title='a', project=project, is_complete=True)
        Task.objects.create(title='b', project=project, is_complete=True)
        Task.objects.create(title='c', project=project, is_complete=False)
        resp = self.client.get(reverse('project-detail', args=[project.id]))
        self.assertEqual(resp.data['task_count'], 3)
        self.assertEqual(resp.data['completed_task_count'], 2)

    def test_filter_by_status(self):
        Project.objects.create(name='A', status='active')
        Project.objects.create(name='B', status='completed')
        resp = self.client.get(self.list_url, {'status': 'completed'})
        self.assertEqual(resp.data['count'], 1)
        self.assertEqual(resp.data['results'][0]['name'], 'B')

    def test_search_by_name(self):
        Project.objects.create(name='Carbon Pipeline')
        Project.objects.create(name='Species Model')
        resp = self.client.get(self.list_url, {'search': 'species'})
        self.assertEqual(resp.data['count'], 1)
        self.assertEqual(resp.data['results'][0]['name'], 'Species Model')

    def test_project_list_counts_no_n_plus_one(self):
        for i in range(5):
            p = Project.objects.create(name=f'P{i}')
            Task.objects.create(title='t', project=p, is_complete=True)
        # 1 count (pagination) + 1 annotated page select; counts must not add
        # a query per row.
        with self.assertNumQueries(2):
            resp = self.client.get(self.list_url)
            for row in resp.data['results']:
                _ = row['task_count'], row['completed_task_count']


class ProjectSummaryActionTests(APITestCase):
    def test_summary_counts(self):
        project = Project.objects.create(name='Website')
        Task.objects.create(title='a', project=project, is_complete=True)
        Task.objects.create(title='b', project=project, is_complete=True)
        Task.objects.create(title='c', project=project, is_complete=False)

        url = reverse('project-summary', args=[project.id])
        resp = self.client.get(url)
        self.assertEqual(resp.status_code, status.HTTP_200_OK)
        self.assertEqual(resp.data['id'], project.id)
        self.assertEqual(resp.data['name'], 'Website')
        self.assertEqual(resp.data['total_tasks'], 3)
        self.assertEqual(resp.data['completed_tasks'], 2)

    def test_summary_missing_project_returns_404(self):
        resp = self.client.get(reverse('project-summary', args=[9999]))
        self.assertEqual(resp.status_code, status.HTTP_404_NOT_FOUND)

    def test_summary_project_with_no_tasks(self):
        project = Project.objects.create(name='Empty')
        resp = self.client.get(reverse('project-summary', args=[project.id]))
        self.assertEqual(resp.data['total_tasks'], 0)
        self.assertEqual(resp.data['completed_tasks'], 0)


class TaskAPITests(APITestCase):
    def setUp(self):
        self.list_url = reverse('task-list')
        self.p1 = Project.objects.create(name='P1')
        self.p2 = Project.objects.create(name='P2')
        Task.objects.create(
            title='High done', project=self.p1, priority='high', is_complete=True
        )
        Task.objects.create(
            title='Urgent open', project=self.p1, priority='urgent', is_complete=False
        )
        Task.objects.create(
            title='Low open p2', project=self.p2, priority='low', is_complete=False
        )

    def test_create_task(self):
        resp = self.client.post(
            self.list_url,
            {'title': 'New', 'project': self.p1.id, 'priority': 'medium'},
            format='json',
        )
        self.assertEqual(resp.status_code, status.HTTP_201_CREATED)
        self.assertEqual(resp.data['project_name'], 'P1')

    def test_create_task_invalid_priority_returns_400(self):
        resp = self.client.post(
            self.list_url,
            {'title': 'Bad', 'project': self.p1.id, 'priority': 'bogus'},
            format='json',
        )
        self.assertEqual(resp.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn('priority', resp.data)

    def test_filter_by_project(self):
        resp = self.client.get(self.list_url, {'project': self.p1.id})
        self.assertEqual(resp.data['count'], 2)

    def test_filter_by_priority(self):
        resp = self.client.get(self.list_url, {'priority': 'urgent'})
        self.assertEqual(resp.data['count'], 1)
        self.assertEqual(resp.data['results'][0]['title'], 'Urgent open')

    def test_filter_by_is_complete(self):
        resp = self.client.get(self.list_url, {'is_complete': 'false'})
        self.assertEqual(resp.data['count'], 2)

    def test_combined_filters(self):
        resp = self.client.get(
            self.list_url, {'project': self.p1.id, 'is_complete': 'true'}
        )
        self.assertEqual(resp.data['count'], 1)
        self.assertEqual(resp.data['results'][0]['title'], 'High done')

    def test_ordering(self):
        resp = self.client.get(self.list_url, {'ordering': 'title'})
        titles = [t['title'] for t in resp.data['results']]
        self.assertEqual(titles, sorted(titles))

    def test_project_name_no_n_plus_one(self):
        # select_related('project') => one query for the page regardless of row
        # count (the task list SELECT). Assert a fixed, small query count.
        with self.assertNumQueries(2):  # 1 count (pagination) + 1 page select
            resp = self.client.get(self.list_url)
            self.assertEqual(resp.data['count'], 3)
            # touch project_name on every row to prove no extra queries fire
            _ = [row['project_name'] for row in resp.data['results']]


class PaginationTests(APITestCase):
    def test_page_size_is_20(self):
        project = Project.objects.create(name='Bulk')
        Task.objects.bulk_create(
            [Task(title=f't{i}', project=project) for i in range(25)]
        )
        resp = self.client.get(reverse('task-list'))
        self.assertEqual(resp.data['count'], 25)
        self.assertEqual(len(resp.data['results']), 20)
        self.assertIsNotNone(resp.data['next'])

        resp_p2 = self.client.get(reverse('task-list'), {'page': 2})
        self.assertEqual(len(resp_p2.data['results']), 5)
