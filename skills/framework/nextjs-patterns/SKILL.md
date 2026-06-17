---
name: nextjs-patterns
description: Next.js App Router architecture patterns covering server/client component boundaries, data fetching, server actions, middleware, and streaming with Suspense.
domain: framework
subdomain: nextjs
origin: agentix
tags: [nextjs, app-router, server-components, server-actions, middleware, streaming]
tools:
  - file_search
  - file_read
  - file_edit
  - file_write
  - shell
---

# Next.js App Router Patterns

## When to Activate

Activate this skill when working on a Next.js application that uses the App Router (`app/` directory). Specifically when:

- Deciding whether a component should be a server or client component
- Implementing data fetching in route handlers or server components
- Creating or refactoring server actions
- Writing middleware for request interception
- Implementing streaming or Suspense boundaries
- Migrating from Pages Router to App Router patterns

## Workflow

1. **Identify component boundary** — Determine if the component needs interactivity, browser APIs, or state. If not, default to a server component.
2. **Choose data fetching strategy** — Use `fetch` with `revalidate` in server components; avoid `useEffect` for data loading.
3. **Implement server actions** — Co-locate mutations as server actions; validate input with Zod or similar schemas.
4. **Add middleware** — Place request-level logic (auth checks, redirects, locale) in `middleware.ts`.
5. **Configure streaming** — Wrap async-dependent subtrees in `<Suspense>` to stream partial HTML.
6. **Validate** — Run the dev server and confirm no client/server boundary violations.

## Decision Matrix

| Component Characteristic       | Server Component | Client Component |
|-------------------------------|-----------------|-----------------|
| No interactivity / state      | ✅              |                 |
| Reads from DB / filesystem    | ✅              |                 |
| Accesses cookies / headers    | ✅              |                 |
| Uses `onClick`, `onChange`    |                 | ✅              |
| Uses `useState`, `useEffect`  |                 | ✅              |
| Uses browser APIs             |                 | ✅              |
| Heavy client bundle concern   | ✅              |                 |
| Needs real-time client updates |                | ✅              |

### Data Fetching Strategy

| Data Requirement              | Pattern                            |
|------------------------------|------------------------------------|
| Static / infrequently changes| `fetch` with `revalidate` (ISR)    |
| Dynamic / per-request        | `fetch` with `cache: 'no-store'`   |
| User-specific / auth-gated   | Server component + `cookies()`     |
| Real-time / client-driven    | Client component + SWR / React Query |

### Server Action Patterns

| Mutation Type                | Pattern                                  |
|-----------------------------|------------------------------------------|
| Form submission              | `"use server"` function + `useFormState` |
| Optimistic update            | Client transition + server action        |
| File upload                  | FormData + server action                 |
| Batch mutations              | Single action with array input           |

## Examples

### Server Component with Data Fetching

```tsx
// app/posts/page.tsx
interface Post {
  id: number;
  title: string;
  body: string;
}

export const revalidate = 60;

export default async function PostsPage() {
  const posts: Post[] = await fetch('https://api.example.com/posts', {
    next: { revalidate: 60 },
  }).then((r) => r.json());

  return (
    <ul>
      {posts.map((post) => (
        <li key={post.id}>{post.title}</li>
      ))}
    </ul>
  );
}
```

### Client Component Boundary

```tsx
// app/components/like-button.tsx
'use client';

import { useState } from 'react';

interface LikeButtonProps {
  initialLiked: boolean;
  postId: number;
}

export function LikeButton({ initialLiked, postId }: LikeButtonProps) {
  const [liked, setLiked] = useState(initialLiked);

  return (
    <button onClick={() => setLiked(!liked)}>
      {liked ? '♥' : '♡'}
    </button>
  );
}
```

### Server Action with Validation

```tsx
// app/actions/create-post.ts
'use server';

import { z } from 'zod';

const schema = z.object({
  title: z.string().min(1).max(200),
  body: z.string().min(1),
});

export async function createPost(formData: FormData) {
  const parsed = schema.safeParse({
    title: formData.get('title'),
    body: formData.get('body'),
  });

  if (!parsed.success) {
    return { error: parsed.error.flatten().fieldErrors };
  }

  await db.post.create({ data: parsed.data });
  revalidatePath('/posts');
}
```

### Streaming with Suspense

```tsx
// app/dashboard/page.tsx
import { Suspense } from 'react';

async function RecentOrders() {
  const orders = await fetchOrders();
  return <OrderList orders={orders} />;
}

async function RevenueChart() {
  const revenue = await fetchRevenue();
  return <Chart data={revenue} />;
}

export default function DashboardPage() {
  return (
    <div>
      <Suspense fallback={<Skeleton />}>
        <RecentOrders />
      </Suspense>
      <Suspense fallback={<ChartSkeleton />}>
        <RevenueChart />
      </Suspense>
    </div>
  );
}
```

### Middleware

```ts
// middleware.ts
import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';

export function middleware(request: NextRequest) {
  const token = request.cookies.get('session')?.value;

  if (!token && !request.nextUrl.pathname.startsWith('/login')) {
    return NextResponse.redirect(new URL('/login', request.url));
  }

  return NextResponse.next();
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico).*)'],
};
```

## Anti-Patterns

| Anti-Pattern                                | Why It's Harmful                                       | Correct Approach                                      |
|--------------------------------------------|--------------------------------------------------------|-------------------------------------------------------|
| `"use client"` on every component          | Eliminates server rendering benefits; ships unnecessary JS | Default to server component; add `"use client"` only when needed |
| Fetching data in client with `useEffect`   | Waterfall requests, no streaming, poor SEO             | Fetch in server components directly                   |
| Mixing server and client logic in one file  | Unclear boundary; causes runtime errors                | Split into server + client files with clear props interface |
| Server actions without input validation     | Security vulnerability; unvalidated server-side code   | Always validate with Zod or equivalent schema         |
| Blocking the page for all data             | Slow TTFB; nothing renders until all data resolves     | Use Suspense boundaries to stream partial content     |
| Heavy computation in middleware             | Blocks every request; degrades performance             | Keep middleware lightweight; move logic to route handlers |
| Storing sensitive data in client components | Exposed to the browser                                 | Keep secrets in server components and actions only    |
