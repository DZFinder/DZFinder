---
name: django-patterns
description: Django web framework patterns covering class-based views, model design, QuerySet optimization, middleware, and Django REST framework.
domain: framework
subdomain: django
origin: agentix
tags: [django, django-orm, class-based-views, django-rest, queryset-optimization, middleware]
tools:
  - file_search
  - file_read
  - file_edit
  - file_write
  - shell
---

# Django Web Framework Patterns

## When to Activate

Activate this skill when building or maintaining a Django application. Specifically when:

- Choosing between function-based and class-based views
- Designing models and their relationships
- Optimizing database queries to avoid N+1 problems
- Writing or refactoring middleware
- Building REST APIs with Django REST Framework
- Structuring a Django project for maintainability

## Workflow

1. **Design models** — Define models with proper relationships, constraints, and indexes.
2. **Choose view type** — Use the decision matrix to select FBV or CBV.
3. **Optimize queries** — Apply `select_related`, `prefetch_related`, and `only`/`defer`.
4. **Add middleware** — Layer request/response processing for cross-cutting concerns.
5. **Build API layer** — Use DRF serializers, viewsets, and routers for REST endpoints.
6. **Verify** — Run `manage.py check`; confirm with `django-debug-toolbar` for query counts.

## Decision Matrix

### View Complexity → FBV / CBV

| View Complexity                  | View Type        | Pattern                                     |
|---------------------------------|------------------|---------------------------------------------|
| Simple read / template render    | FBV              | Direct `render` with context                |
| Single model CRUD               | CBV (generic)    | `CreateView`, `UpdateView`, `DeleteView`    |
| List + pagination               | CBV (ListView)   | `ListView` with `paginate_by`               |
| Detail view                     | CBV (DetailView) | `DetailView` with `get_object`              |
| Multi-step / complex flow       | FBV or CBV mixin | Custom logic; compose mixins as needed      |
| API endpoint (CRUD)             | DRF ViewSet      | `ModelViewSet` + Router                     |
| API endpoint (custom action)    | DRF ViewSet      | `@action` decorator on ViewSet              |
| API endpoint (read-only)        | DRF ViewSet      | `ReadOnlyModelViewSet`                      |

### Query Optimization Strategy

| Scenario                         | Optimization                   | Example                                    |
|---------------------------------|-------------------------------|--------------------------------------------|
| ForeignKey access (1-to-1, many-to-1) | `select_related`          | `Book.objects.select_related('author')`    |
| Reverse ForeignKey (1-to-many)  | `prefetch_related`            | `Author.objects.prefetch_related('books')` |
| ManyToMany access               | `prefetch_related`            | `Tag.objects.prefetch_related('articles')` |
| Only need specific fields       | `only` / `defer`              | `Book.objects.only('title', 'author_id')`  |
| Count annotations               | `annotate` + `Count`          | `Author.objects.annotate(book_count=Count('books'))` |
| Conditional queries             | `Case` / `When`               | Annotate with conditional logic            |
| Large result sets               | `.iterator()`                 | Stream without loading all into memory     |

## Examples

### Class-Based Views

```python
# views/books.py
from django.views.generic import ListView, DetailView, CreateView, UpdateView
from django.contrib.auth.mixins import LoginRequiredMixin
from django.urls import reverse_lazy

from .models import Book
from .forms import BookForm


class BookListView(ListView):
    model = Book
    template_name = "books/list.html"
    context_object_name = "books"
    paginate_by = 20

    def get_queryset(self):
        return (
            Book.objects
            .select_related("author")
            .only("id", "title", "published_date", "author__name")
            .filter(published=True)
            .order_by("-published_date")
        )


class BookDetailView(DetailView):
    model = Book
    template_name = "books/detail.html"
    context_object_name = "book"

    def get_queryset(self):
        return Book.objects.select_related("author").prefetch_related("reviews")


class BookCreateView(LoginRequiredMixin, CreateView):
    model = Book
    form_class = BookForm
    template_name = "books/form.html"

    def form_valid(self, form):
        form.instance.created_by = self.request.user
        return super().form_valid(form)


class BookUpdateView(LoginRequiredMixin, UpdateView):
    model = Book
    form_class = BookForm
    template_name = "books/form.html"
```

### Model Design

```python
# models.py
from django.db import models
from django.core.validators import MinValueValidator


class Author(models.Model):
    name = models.CharField(max_length=200, db_index=True)
    bio = models.TextField(blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["name"]
        indexes = [
            models.Index(fields=["name"]),
        ]

    def __str__(self) -> str:
        return self.name


class Book(models.Model):
    title = models.CharField(max_length=300, db_index=True)
    author = models.ForeignKey(
        Author,
        on_delete=models.CASCADE,
        related_name="books",
    )
    isbn = models.CharField(max_length=13, unique=True)
    published_date = models.DateField()
    price = models.DecimalField(
        max_digits=10,
        decimal_places=2,
        validators=[MinValueValidator(0)],
    )
    published = models.BooleanField(default=False)
    created_by = models.ForeignKey(
        "auth.User",
        on_delete=models.SET_NULL,
        null=True,
        related_name="books",
    )
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["-published_date"]
        indexes = [
            models.Index(fields=["title"]),
            models.Index(fields=["published_date"]),
            models.Index(fields=["published", "published_date"]),
        ]
        constraints = [
            models.CheckConstraint(
                check=models.Q(price__gte=0),
                name="price_non_negative",
            ),
        ]

    def __str__(self) -> str:
        return self.title
```

### QuerySet Optimization

```python
# services/book_service.py
from django.db.models import Count, Avg, Q, Case, When, Value
from .models import Book, Author


def get_books_with_stats():
    return (
        Book.objects
        .select_related("author")
        .prefetch_related("reviews")
        .annotate(
            review_count=Count("reviews"),
            avg_rating=Avg("reviews__rating"),
            is_highly_rated=Case(
                When(avg_rating__gte=4.0, then=Value(True)),
                default=Value(False),
            ),
        )
        .filter(published=True)
        .only(
            "id", "title", "published_date",
            "author__id", "author__name",
        )
    )


def get_authors_with_book_count():
    return (
        Author.objects
        .annotate(book_count=Count("books"))
        .filter(book_count__gt=0)
        .order_by("-book_count")
    )


def stream_all_books():
    return (
        Book.objects
        .select_related("author")
        .iterator(chunk_size=500)
    )
```

### Middleware

```python
# middleware/timing.py
import time
import logging

logger = logging.getLogger(__name__)


class RequestTimingMiddleware:
    def __init__(self, get_response):
        self.get_response = get_response

    def __call__(self, request):
        start = time.perf_counter()
        response = self.get_response(request)
        elapsed = time.perf_counter() - start
        response["X-Response-Time"] = f"{elapsed:.3f}s"
        logger.info(
            "%s %s - %.3fs", request.method, request.path, elapsed,
        )
        return response
```

```python
# middleware/request_id.py
import uuid

class RequestIdMiddleware:
    def __init__(self, get_response):
        self.get_response = get_response

    def __call__(self, request):
        request.id = request.headers.get("X-Request-ID", str(uuid.uuid4()))
        response = self.get_response(request)
        response["X-Request-ID"] = request.id
        return response
```

### Django REST Framework

```python
# serializers.py
from rest_framework import serializers
from .models import Book, Author


class AuthorSerializer(serializers.ModelSerializer):
    book_count = serializers.IntegerField(read_only=True)

    class Meta:
        model = Author
        fields = ["id", "name", "bio", "book_count"]


class BookListSerializer(serializers.ModelSerializer):
    author_name = serializers.CharField(source="author.name", read_only=True)

    class Meta:
        model = Book
        fields = ["id", "title", "author_name", "published_date", "price"]


class BookDetailSerializer(serializers.ModelSerializer):
    author = AuthorSerializer(read_only=True)
    avg_rating = serializers.FloatField(read_only=True)

    class Meta:
        model = Book
        fields = [
            "id", "title", "author", "isbn",
            "published_date", "price", "avg_rating",
        ]


class BookCreateSerializer(serializers.ModelSerializer):
    class Meta:
        model = Book
        fields = ["title", "author", "isbn", "published_date", "price"]
```

```python
# viewsets.py
from rest_framework import viewsets, permissions, filters, status
from rest_framework.decorators import action
from rest_framework.response import Response

from .models import Book
from .serializers import BookListSerializer, BookDetailSerializer, BookCreateSerializer
from .services import book_service


class BookViewSet(viewsets.ModelViewSet):
    permission_classes = [permissions.IsAuthenticatedOrReadOnly]
    filter_backends = [filters.SearchFilter, filters.OrderingFilter]
    search_fields = ["title", "author__name"]
    ordering_fields = ["published_date", "price"]

    def get_queryset(self):
        return book_service.get_books_with_stats()

    def get_serializer_class(self):
        if self.action == "list":
            return BookListSerializer
        if self.action == "retrieve":
            return BookDetailSerializer
        if self.action in ("create", "update", "partial_update"):
            return BookCreateSerializer
        return BookDetailSerializer

    @action(detail=True, methods=["post"])
    def publish(self, request, pk=None):
        book = self.get_object()
        book.published = True
        book.save(update_fields=["published"])
        return Response({"status": "published"}, status=status.HTTP_200_OK)
```

```python
# urls.py
from rest_framework.routers import DefaultRouter
from .viewsets import BookViewSet

router = DefaultRouter()
router.register("books", BookViewSet, basename="book")

urlpatterns = router.urls
```

## Anti-Patterns

| Anti-Pattern                                | Why It's Harmful                                        | Correct Approach                                         |
|--------------------------------------------|---------------------------------------------------------|----------------------------------------------------------|
| N+1 queries (accessing related objects in loop) | Hundreds of DB queries per request; severe perf hit | Use `select_related` / `prefetch_related`              |
| Fat views with business logic              | Not reusable; hard to test; violates SRP                | Extract into service layer; views orchestrate only       |
| Raw SQL when ORM suffices                  | Bypasses model layer; no auto-escaping; brittle         | Use ORM; raw SQL only for truly complex queries          |
| No pagination on list views                | Memory and DB load explosion; slow responses            | Always paginate: `paginate_by` or DRF pagination         |
| `models.CharField(blank=True)` without `null=True` for text | Inconsistent empty value handling                 | Use `blank=True` for CharField/TextField; `null=True` only for non-string fields |
| Storing files in the database              | Bloated DB; no CDN caching; backup issues               | Use `FileField` with object storage (S3, etc.)          |
| Using `@property` for DB queries on models | Called per instance; N+1 in loops; not cacheable        | Use `annotate` at queryset level instead                 |
