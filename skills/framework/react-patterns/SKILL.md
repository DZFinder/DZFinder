---
name: react-patterns
description: React component patterns covering compound components, render props, custom hooks, context patterns, and performance optimization with memo, useMemo, and useCallback.
domain: framework
subdomain: react
origin: agentix
tags: [react, compound-components, custom-hooks, context-patterns, memo, performance-optimization]
tools:
  - file_search
  - file_read
  - file_edit
  - file_write
  - shell
---

# React Component Patterns

## When to Activate

Activate this skill when designing or refactoring React components. Specifically when:

- Deciding between component composition strategies
- Creating reusable UI primitives with compound components
- Extracting shared stateful logic into custom hooks
- Managing state across deeply nested components
- Optimizing render performance
- Eliminating prop drilling or stale closures

## Workflow

1. **Identify the problem** — Determine whether the issue is state sharing, reusability, performance, or composition.
2. **Select the pattern** — Use the decision matrix below to choose the appropriate pattern.
3. **Implement** — Apply the pattern with clear interfaces and minimal coupling.
4. **Verify performance** — Profile renders; confirm memoization is necessary before applying it.
5. **Test** — Write tests that verify behavior, not implementation details.

## Decision Matrix

### State Complexity → Pattern

| State Complexity              | Pattern                     | When to Use                                    |
|------------------------------|-----------------------------|------------------------------------------------|
| Single value, local           | `useState`                  | Simple toggle, input, counter                  |
| Related values, local         | `useReducer`                | Forms, multi-step flows, complex transitions   |
| Shared across siblings        | Context + custom hook       | Theme, locale, auth state                      |
| Shared across distant tree    | Context + reducer           | Global app state (avoid if possible)           |
| External / server state       | Data fetching hook / library| API data, cached queries                       |
| Side-effect orchestration     | Custom hook                 | Reusable async logic, subscriptions            |
| Parent-child coordination     | Compound component          | Tabs, accordions, selects, menus               |
| Flexible rendering            | Render props / children fn  | List virtualization, animation wrappers        |

### Performance Decision

| Symptom                         | Pattern                          | Only If                                    |
|--------------------------------|----------------------------------|--------------------------------------------|
| Child re-renders on parent update | `React.memo`                    | Child is expensive to render               |
| Expensive computation per render | `useMemo`                       | Computation is measurable cost             |
| Stable callback reference needed | `useCallback`                   | Passed to memoized child or used as dep    |
| Layout measurement              | `useLayoutEffect`               | Must read/write DOM before paint           |
| Deferred non-urgent update      | `useTransition` / `startTransition` | Heavy re-render can wait                 |

## Examples

### Compound Components

```tsx
// components/tabs.tsx
import { createContext, useContext, useState, ReactNode } from 'react';

interface TabsContextValue {
  activeIndex: number;
  setActiveIndex: (index: number) => void;
}

const TabsContext = createContext<TabsContextValue | null>(null);

function useTabsContext() {
  const ctx = useContext(TabsContext);
  if (!ctx) throw new Error('Tabs components must be used within <Tabs>');
  return ctx;
}

interface TabsProps {
  defaultIndex?: number;
  children: ReactNode;
}

export function Tabs({ defaultIndex = 0, children }: TabsProps) {
  const [activeIndex, setActiveIndex] = useState(defaultIndex);
  return (
    <TabsContext.Provider value={{ activeIndex, setActiveIndex }}>
      {children}
    </TabsContext.Provider>
  );
}

interface TabListProps {
  children: ReactNode;
}

export function TabList({ children }: TabListProps) {
  return <div role="tablist">{children}</div>;
}

interface TabProps {
  index: number;
  children: ReactNode;
}

export function Tab({ index, children }: TabProps) {
  const { activeIndex, setActiveIndex } = useTabsContext();
  return (
    <button
      role="tab"
      aria-selected={activeIndex === index}
      onClick={() => setActiveIndex(index)}
    >
      {children}
    </button>
  );
}

interface TabPanelProps {
  index: number;
  children: ReactNode;
}

export function TabPanel({ index, children }: TabPanelProps) {
  const { activeIndex } = useTabsContext();
  if (activeIndex !== index) return null;
  return <div role="tabpanel">{children}</div>;
}
```

```tsx
// Usage
<Tabs defaultIndex={0}>
  <TabList>
    <Tab index={0}>Profile</Tab>
    <Tab index={1}>Settings</Tab>
  </TabList>
  <TabPanel index={0}><ProfileForm /></TabPanel>
  <TabPanel index={1}><SettingsForm /></TabPanel>
</Tabs>
```

### Custom Hook with Cleanup

```tsx
// hooks/use-debounce.ts
import { useState, useEffect } from 'react';

export function useDebounce<T>(value: T, delay: number): T {
  const [debouncedValue, setDebouncedValue] = useState<T>(value);

  useEffect(() => {
    const timer = setTimeout(() => setDebouncedValue(value), delay);
    return () => clearTimeout(timer);
  }, [value, delay]);

  return debouncedValue;
}
```

### Context Pattern with Custom Hook

```tsx
// context/auth.tsx
import { createContext, useContext, useState, ReactNode } from 'react';

interface User {
  id: string;
  email: string;
}

interface AuthContextValue {
  user: User | null;
  login: (email: string, password: string) => Promise<void>;
  logout: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);

  const login = async (email: string, password: string) => {
    const response = await fetch('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    });
    const data = await response.json();
    setUser(data.user);
  };

  const logout = () => setUser(null);

  return (
    <AuthContext.Provider value={{ user, login, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
```

### Performance Patterns

```tsx
import { memo, useMemo, useCallback } from 'react';

interface ExpensiveListProps {
  items: Item[];
  onSelect: (id: string) => void;
}

const ExpensiveList = memo(function ExpensiveList({ items, onSelect }: ExpensiveListProps) {
  return (
    <ul>
      {items.map((item) => (
        <li key={item.id} onClick={() => onSelect(item.id)}>
          {item.name}
        </li>
      ))}
    </ul>
  );
});

interface DashboardProps {
  rawItems: Item[];
  filter: string;
  onSelect: (id: string) => void;
}

export function Dashboard({ rawItems, filter, onSelect }: DashboardProps) {
  const filteredItems = useMemo(
    () => rawItems.filter((item) => item.category === filter),
    [rawItems, filter],
  );

  const handleSelect = useCallback(
    (id: string) => onSelect(id),
    [onSelect],
  );

  return <ExpensiveList items={filteredItems} onSelect={handleSelect} />;
}
```

### Render Props

```tsx
// components/mouse-tracker.tsx
import { useState, ReactNode } from 'react';

interface Position {
  x: number;
  y: number;
}

interface MouseTrackerProps {
  children: (position: Position) => ReactNode;
}

export function MouseTracker({ children }: MouseTrackerProps) {
  const [position, setPosition] = useState<Position>({ x: 0, y: 0 });

  return (
    <div
      onMouseMove={(e) => setPosition({ x: e.clientX, y: e.clientY })}
    >
      {children(position)}
    </div>
  );
}
```

## Anti-Patterns

| Anti-Pattern                                | Why It's Harmful                                        | Correct Approach                                         |
|--------------------------------------------|---------------------------------------------------------|----------------------------------------------------------|
| Prop drilling through many layers           | Brittle; every intermediate component must pass props   | Use context or composition to skip layers                |
| Unnecessary re-renders without memoization  | Performance degradation on large lists/forms            | Profile first; add `memo`/`useMemo` only when measured   |
| Stale closures in effects / callbacks       | Reads outdated state; causes bugs                       | Use functional updates or include correct dependencies   |
| Overusing `useEffect` for derived state     | Sync chains; extra renders; race conditions             | Compute during render; remove effect entirely            |
| Giant context with frequent updates         | Every consumer re-renders on any change                 | Split contexts by update frequency; extract primitives   |
| Mutable refs for render-affecting state     | Refs don't trigger re-renders; UI out of sync           | Use `useState` for anything the UI depends on            |
| Copy-pasting hook logic across components   | Duplicated bugs; inconsistent behavior                  | Extract into shared custom hook                           |
