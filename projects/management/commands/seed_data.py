"""Seed the database with realistic Projects and Tasks.

Usage:
    python manage.py seed_data                     # 50 projects, 200 tasks
    python manage.py seed_data --projects 50 --tasks 200
    python manage.py seed_data --clear             # wipe existing rows first
    python manage.py seed_data --seed 42           # deterministic output
"""

import random

from django.core.management.base import BaseCommand, CommandError
from django.db import transaction
from django.utils import timezone
from faker import Faker

from projects.models import Project, Task

# Weighted distributions so the data looks plausible rather than uniform.
PROJECT_STATUS_WEIGHTS = {
    Project.Status.PLANNING: 0.15,
    Project.Status.ACTIVE: 0.40,
    Project.Status.ON_HOLD: 0.10,
    Project.Status.COMPLETED: 0.25,
    Project.Status.ARCHIVED: 0.10,
}

TASK_PRIORITY_WEIGHTS = {
    Task.Priority.LOW: 0.30,
    Task.Priority.MEDIUM: 0.40,
    Task.Priority.HIGH: 0.20,
    Task.Priority.URGENT: 0.10,
}

# Building blocks for realistic-sounding project + task names.
PROJECT_PREFIXES = [
    'Website', 'Mobile App', 'API', 'Data Platform', 'Marketing',
    'Onboarding', 'Billing', 'Analytics', 'Infrastructure', 'Security',
    'Customer Portal', 'Internal Tools', 'Design System', 'Search',
    'Notifications', 'Payments', 'Reporting', 'Migration', 'Compliance',
]
PROJECT_SUFFIXES = [
    'Revamp', 'Launch', 'Migration', 'Overhaul', 'Rollout', 'Initiative',
    'Modernization', 'Integration', 'Redesign', 'Optimization', 'Cleanup',
    'Hardening', 'Expansion', 'Pilot', 'Refactor',
]
TASK_VERBS = [
    'Design', 'Implement', 'Refactor', 'Review', 'Test', 'Document',
    'Deploy', 'Investigate', 'Fix', 'Optimize', 'Migrate', 'Configure',
    'Audit', 'Prototype', 'Integrate', 'Update', 'Remove', 'Benchmark',
]
TASK_NOUNS = [
    'login flow', 'database schema', 'CI pipeline', 'landing page',
    'payment gateway', 'search index', 'user dashboard', 'email templates',
    'rate limiter', 'caching layer', 'onboarding wizard', 'admin panel',
    'webhook handler', 'data export', 'permission model', 'API endpoints',
    'error logging', 'feature flags', 'background jobs', 'mobile layout',
]


def weighted_choice(weights: dict, rng: random.Random):
    """Pick a key from a {value: weight} mapping using the given RNG."""
    keys = list(weights.keys())
    return rng.choices(keys, weights=[weights[k] for k in keys], k=1)[0]


class Command(BaseCommand):
    help = 'Seed the database with realistic projects and tasks.'

    def add_arguments(self, parser):
        parser.add_argument(
            '--projects', type=int, default=50,
            help='Number of projects to create (default: 50).',
        )
        parser.add_argument(
            '--tasks', type=int, default=200,
            help='Number of tasks to create across all projects (default: 200).',
        )
        parser.add_argument(
            '--clear', action='store_true',
            help='Delete existing projects and tasks before seeding.',
        )
        parser.add_argument(
            '--seed', type=int, default=None,
            help='Random seed for reproducible data.',
        )

    @transaction.atomic
    def handle(self, *args, **options):
        num_projects = options['projects']
        num_tasks = options['tasks']

        if num_projects < 1:
            raise CommandError('--projects must be >= 1')
        if num_tasks < 0:
            raise CommandError('--tasks must be >= 0')

        rng = random.Random(options['seed'])
        fake = Faker()
        if options['seed'] is not None:
            Faker.seed(options['seed'])

        if options['clear']:
            deleted_tasks = Task.objects.count()
            deleted_projects = Project.objects.count()
            Task.objects.all().delete()
            Project.objects.all().delete()
            self.stdout.write(
                self.style.WARNING(
                    f'Cleared {deleted_projects} projects and '
                    f'{deleted_tasks} tasks.'
                )
            )

        # --- Projects ---------------------------------------------------
        projects = []
        used_names = set()
        for _ in range(num_projects):
            # Keep names unique-ish without an infinite loop.
            for _attempt in range(10):
                name = (
                    f'{rng.choice(PROJECT_PREFIXES)} '
                    f'{rng.choice(PROJECT_SUFFIXES)}'
                )
                if name not in used_names:
                    used_names.add(name)
                    break
            else:
                name = f'{name} {rng.randint(2, 99)}'
            projects.append(
                Project(
                    name=name,
                    description=fake.paragraph(nb_sentences=rng.randint(2, 4)),
                    status=weighted_choice(PROJECT_STATUS_WEIGHTS, rng),
                )
            )
        # On PostgreSQL, bulk_create populates each instance's PK (RETURNING),
        # so we can read the new ids straight off the returned objects.
        projects = Project.objects.bulk_create(projects)
        project_ids = [p.id for p in projects]

        # --- Tasks ------------------------------------------------------
        today = timezone.now().date()
        tasks = []
        for _ in range(num_tasks):
            priority = weighted_choice(TASK_PRIORITY_WEIGHTS, rng)

            # Spread due dates from ~60 days in the past to ~90 in the future.
            offset = rng.randint(-60, 90)
            due_date = today + timezone.timedelta(days=offset)
            # ~15% of tasks have no due date at all.
            if rng.random() < 0.15:
                due_date = None

            # Past-due tasks are more likely to already be complete.
            if due_date is not None and due_date < today:
                is_complete = rng.random() < 0.75
            else:
                is_complete = rng.random() < 0.25

            tasks.append(
                Task(
                    title=f'{rng.choice(TASK_VERBS)} {rng.choice(TASK_NOUNS)}',
                    project_id=rng.choice(project_ids),
                    assignee=fake.name(),
                    priority=priority,
                    due_date=due_date,
                    is_complete=is_complete,
                )
            )
        Task.objects.bulk_create(tasks)

        self.stdout.write(
            self.style.SUCCESS(
                f'Seeded {len(projects)} projects and {len(tasks)} tasks.'
            )
        )
