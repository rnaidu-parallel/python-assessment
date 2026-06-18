# ORM Notes

## 1. Projects with task count + most recent task due date (single query, `annotate`)

```python
from django.db.models import Count, Max
from projects.models import Project

projects = (
    Project.objects
    .annotate(
        task_count=Count('tasks'),
        latest_due_date=Max('tasks__due_date'),
    )
    .order_by('-created_at')
)

for p in projects:
    print(p.name, p.task_count, p.latest_due_date)
```

`Count('tasks')` and `Max('tasks__due_date')` both aggregate over the reverse
FK (`Task.project` → `related_name='tasks'`). Django emits **one** SQL statement:
a `LEFT OUTER JOIN` from `project` to `task`, grouped by project. The `LEFT`
join means projects with zero tasks still appear (`task_count=0`,
`latest_due_date=NULL`) — an `INNER` join would drop them.

> Note: combining two aggregates that fan out over the **same** relation is
> safe here. If you aggregated across **two different** relations in one
> `annotate`, the rows would multiply and counts would inflate — you'd need
> `distinct=True` or `Subquery`.

---

## 2. Fixing the N+1 on `project.name` — `select_related` vs `prefetch_related`

The Task list serializer reads `project.name` per row. Without help, Django
lazy-loads `task.project` on first access for **each** task → 1 query for the
task page + N queries for the projects (the classic N+1).

**Fix (already applied in `projects/views.py`):**

```python
class TaskViewSet(viewsets.ModelViewSet):
    queryset = Task.objects.select_related('project').all()
```

### Why `select_related` here (not `prefetch_related`)

| | `select_related` | `prefetch_related` |
|---|---|---|
| Mechanism | SQL `JOIN`, one query | Second query, joined in Python |
| Relationship | FK / OneToOne (the "one" side) | reverse FK / M2M (the "many" side) |
| Result | Related row arrives with the parent | Separate `IN (...)` lookup |

`Task → project` is a **forward ForeignKey** — each task points to exactly one
project. `select_related('project')` folds it into a single `INNER JOIN`, so the
whole page of tasks + their projects comes back in **one** query. That is the
right tool for the "to-one" direction.

`prefetch_related` would be correct for the **opposite** direction —
e.g. listing projects and accessing `project.tasks.all()` (to-many). There a
JOIN can't collapse cleanly, so Django runs a second `SELECT ... WHERE
project_id IN (...)` and stitches the children onto each parent in Python.

Rule of thumb: **to-one → `select_related`, to-many → `prefetch_related`.**

---

## 3. Raw SQL equivalent of the `annotate` query (and differences)

This is the **actual** SQL Django generated for the query in §1 (captured via
`str(queryset.query)` against PostgreSQL):

```sql
SELECT
    "projects_project"."id",
    "projects_project"."name",
    "projects_project"."description",
    "projects_project"."status",
    "projects_project"."created_at",
    "projects_project"."updated_at",
    COUNT("projects_task"."id")        AS "task_count",
    MAX("projects_task"."due_date")    AS "latest_due_date"
FROM "projects_project"
LEFT OUTER JOIN "projects_task"
    ON ("projects_project"."id" = "projects_task"."project_id")
GROUP BY "projects_project"."id"
ORDER BY "projects_project"."created_at" DESC;
```

Run it directly through the ORM if you want model instances back:

```python
from projects.models import Project

projects = Project.objects.raw(
    """
    SELECT p.*,
           COUNT(t.id)     AS task_count,
           MAX(t.due_date) AS latest_due_date
    FROM projects_project p
    LEFT OUTER JOIN projects_task t ON p.id = t.project_id
    GROUP BY p.id
    ORDER BY p.created_at DESC
    """
)
```

### Differences between the hand-written raw SQL and the ORM version

- **`GROUP BY` scope.** Django groups by `"projects_project"."id"` only. That is
  valid on PostgreSQL because `id` is the primary key, so every selected
  `project` column is functionally dependent on it. A naive hand-written query
  on a stricter engine (or under `ONLY_FULL_GROUP_BY` on MySQL) might force you
  to list every non-aggregated column in `GROUP BY`. The ORM relies on PG's
  functional-dependency support to keep it to the PK.
- **Explicit column list vs `p.*`.** The ORM enumerates each concrete field
  (it never emits `SELECT *`), which keeps results stable if the table schema
  changes. `raw()` with `p.*` is convenient but order-/shape-sensitive.
- **Identifier quoting & joins.** The ORM fully quotes identifiers and always
  uses `LEFT OUTER JOIN` for nullable reverse relations so zero-task projects
  survive. Hand SQL often defaults to an `INNER JOIN` and silently drops them.
- **Typed Python results.** `annotate` returns real `Project` instances with
  `task_count` / `latest_due_date` as typed attributes (int / date / `None`).
  Raw cursor SQL returns plain tuples or dicts with no model behavior;
  `Model.objects.raw()` restores instances but any column not on the model
  (the aggregates) is attached as a loose attribute.
- **Parameter safety & portability.** ORM-built SQL is automatically
  parameterized and dialect-aware across backends; raw SQL is yours to keep
  injection-safe (`params=[...]`, never f-strings) and is tied to one dialect.
