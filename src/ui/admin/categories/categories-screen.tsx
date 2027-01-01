"use client";

import {
  closestCenter,
  DndContext,
  KeyboardSensor,
  PointerSensor,
  TouchSensor,
  useSensor,
  useSensors,
  type DragEndEvent,
  type UniqueIdentifier,
} from "@dnd-kit/core";
import {
  arrayMove,
  SortableContext,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { GripVertical, LayoutGrid, Pencil, Plus, Trash2 } from "lucide-react";
import { useState, useSyncExternalStore } from "react";
import { z } from "zod";

import {
  adminCategorySchema,
  deleteRefusal,
  itemCountText,
  type AdminCategory,
  type CategoryType,
} from "@/shared/schemas/category";
import { Alert } from "@/ui/components/alert";
import { Button } from "@/ui/components/button";
import { Chip } from "@/ui/components/chip";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogTitle,
} from "@/ui/components/dialog";
import { EmptyState } from "@/ui/components/empty-state";
import { Flash, useFlash } from "@/ui/components/flash";
import { toneFor } from "@/ui/components/placeholder-image";
import { Refreshing } from "@/ui/components/refreshing";
import { Switch } from "@/ui/components/switch";
import { ApiError, callApi, messageOf } from "@/ui/lib/api";
import { cn } from "@/ui/lib/cn";
import { useRefresh } from "@/ui/lib/use-refresh";

import { handleAdminSignInError } from "../admin-session";
import { CategoryForm } from "./category-form";

const TYPES: readonly { type: CategoryType; label: string }[] = [
  { type: "PRODUCT", label: "Product categories" },
  { type: "DISH", label: "Dish categories" },
];

/** The laptop layout: the form sits beside the list instead of in a dialog. */
const LAPTOP = "(min-width: 64rem)";

function subscribe(onChange: () => void) {
  const query = window.matchMedia(LAPTOP);
  query.addEventListener("change", onChange);
  return () => {
    query.removeEventListener("change", onChange);
  };
}

function useLaptop(): boolean {
  return useSyncExternalStore(
    subscribe,
    () => window.matchMedia(LAPTOP).matches,
    () => false,
  );
}

interface CategoriesScreenProps {
  products: AdminCategory[];
  dishes: AdminCategory[];
  initialType: CategoryType;
}

/** A09 Categories (FR-027): two lists, reordered by dragging, with an add / edit form. */
export function CategoriesScreen({ products, dishes, initialType }: CategoriesScreenProps) {
  const { refreshing, refresh } = useRefresh();
  const laptop = useLaptop();
  const [type, setType] = useState<CategoryType>(initialType);
  const [editing, setEditing] = useState<AdminCategory | "new">();
  const [removing, setRemoving] = useState<AdminCategory>();
  const [problem, setProblem] = useState<string>();
  const [busyId, setBusyId] = useState<string>();
  const [flash, setFlash, clearFlash] = useFlash();
  /** The order while a drag is saved, so the list doesn't jump back. */
  const [pendingOrder, setPendingOrder] = useState<{ type: CategoryType; ids: string[] }>();

  const saved = type === "PRODUCT" ? products : dishes;
  const categories =
    pendingOrder?.type === type
      ? pendingOrder.ids.flatMap((id) => saved.filter((category) => category.id === id))
      : saved;
  const editingCategory = editing === "new" ? undefined : editing;
  const nextOrder = saved.reduce((highest, { displayOrder }) => Math.max(highest, displayOrder + 1), 0);

  function showType(next: CategoryType) {
    setType(next);
    setEditing(undefined);
    setProblem(undefined);
    window.history.replaceState(null, "", next === "DISH" ? "?type=dish" : "?");
  }

  function failed(error: unknown) {
    if (!handleAdminSignInError(error)) {
      setProblem(messageOf(error));
    }
  }

  async function setActive(category: AdminCategory, active: boolean) {
    setProblem(undefined);
    setBusyId(category.id);
    try {
      await callApi({
        area: "admin",
        path: `/api/admin/categories/${category.id}`,
        method: "PATCH",
        body: { active, version: category.version },
        response: adminCategorySchema,
      });
      setFlash(
        active ? `${category.name} is shown to customers` : `${category.name} is hidden from customers`,
      );
      refresh();
    } catch (error) {
      failed(error);
    } finally {
      setBusyId(undefined);
    }
  }

  async function remove(category: AdminCategory) {
    setProblem(undefined);
    setBusyId(category.id);
    try {
      await callApi({
        area: "admin",
        path: `/api/admin/categories/${category.id}`,
        method: "DELETE",
        response: z.undefined(),
      });
      setRemoving(undefined);
      if (editingCategory?.id === category.id) {
        setEditing(undefined);
      }
      setFlash(`${category.name} deleted`);
      refresh();
    } catch (error) {
      setRemoving(undefined);
      if (!handleAdminSignInError(error)) {
        setProblem(
          error instanceof ApiError && error.code === "IN_USE"
            ? refusalText(category.name, error.message)
            : messageOf(error),
        );
      }
    } finally {
      setBusyId(undefined);
    }
  }

  function askToRemove(category: AdminCategory) {
    // The list already knows what uses it; the server checks again.
    const refusal = deleteRefusal(category.type, category.items);
    if (refusal === null) {
      setProblem(undefined);
      setRemoving(category);
    } else {
      setProblem(refusalText(category.name, refusal));
    }
  }

  /** Saves the new order as display orders 0, 1, 2…, changing only the ones that moved. */
  async function reorder({ active, over }: DragEndEvent) {
    if (!over || active.id === over.id) {
      return;
    }
    const ids = categories.map(({ id }) => id);
    const moved = arrayMove(ids, ids.indexOf(String(active.id)), ids.indexOf(String(over.id)));
    setPendingOrder({ type, ids: moved });
    setProblem(undefined);
    try {
      for (const [displayOrder, id] of moved.entries()) {
        const category = saved.find((entry) => entry.id === id);
        if (category && category.displayOrder !== displayOrder) {
          await callApi({
            area: "admin",
            path: `/api/admin/categories/${id}`,
            method: "PATCH",
            body: { displayOrder, version: category.version },
            response: adminCategorySchema,
          });
        }
      }
      setFlash("New order saved");
    } catch (error) {
      failed(error);
    } finally {
      setPendingOrder(undefined);
      refresh();
    }
  }

  function formSaved(category: AdminCategory, isNew: boolean) {
    setProblem(undefined);
    setFlash(isNew ? `${category.name} added` : `${category.name} saved`);
    setEditing(isNew && laptop ? "new" : undefined);
    refresh();
  }

  const form = (
    <CategoryForm
      key={`${type}-${editingCategory?.id ?? "new"}-${String(editingCategory?.version ?? nextOrder)}`}
      type={type}
      category={editingCategory}
      nextOrder={nextOrder}
      onSaved={formSaved}
      onCancel={
        editingCategory || !laptop
          ? () => {
              setEditing(undefined);
            }
          : undefined
      }
    />
  );

  return (
    <>
      <div className="flex flex-wrap items-center gap-x-3.5 gap-y-2">
        <h1 className="font-display text-h1 max-lg:sr-only">Categories</h1>
        <span className="text-caption text-ink-600">Drag to change the order customers see</span>
        <Button
          className="ml-auto"
          onClick={() => {
            setProblem(undefined);
            setEditing("new");
          }}
        >
          <Plus aria-hidden />
          Add category
        </Button>
      </div>

      <div
        role="tablist"
        aria-label="Category type"
        className="flex w-full max-w-md rounded-full bg-surface p-1 shadow-sm"
      >
        {TYPES.map((entry) => (
          <button
            key={entry.type}
            type="button"
            role="tab"
            id={`categories-tab-${entry.type}`}
            aria-selected={type === entry.type}
            aria-controls="categories-panel"
            onClick={() => {
              showType(entry.type);
            }}
            className={cn(
              "min-h-11 flex-1 rounded-full px-3 text-label transition-colors",
              type === entry.type ? "bg-brand-700 text-white" : "text-ink-900 hover:bg-brand-100",
            )}
          >
            {entry.label}
          </button>
        ))}
      </div>

      {problem === undefined ? null : (
        <Alert
          tone="problem"
          title={problem}
          action={
            <Button
              variant="text"
              size="sm"
              onClick={() => {
                setProblem(undefined);
              }}
            >
              Dismiss
            </Button>
          }
        />
      )}

      <div
        role="tabpanel"
        id="categories-panel"
        aria-labelledby={`categories-tab-${type}`}
        className="flex flex-col gap-4 lg:grid lg:grid-cols-[minmax(0,1fr)_20rem] lg:items-start lg:gap-5"
      >
        <Refreshing active={refreshing || pendingOrder !== undefined}>
          {categories.length === 0 ? (
            <div className="rounded-lg bg-surface shadow-sm">
              <EmptyState
                title={type === "PRODUCT" ? "No product categories yet" : "No dish categories yet"}
                icon={LayoutGrid}
                text={
                  type === "PRODUCT"
                    ? "Add one, e.g. Vegetables, then put products in it."
                    : "Add one, e.g. South Indian, then tag dishes with it."
                }
              />
            </div>
          ) : (
            <CategoryList
              categories={categories}
              busyId={busyId}
              editingId={editingCategory?.id}
              onReorder={(event) => {
                void reorder(event);
              }}
              onToggle={(category, active) => {
                void setActive(category, active);
              }}
              onEdit={(category) => {
                setProblem(undefined);
                setEditing(category);
              }}
              onDelete={askToRemove}
            />
          )}
          <p className="mt-3 px-1 text-caption text-ink-600">
            Names must be unique. A category in use can&apos;t be deleted — switch it off instead. Switching
            it off hides only the category: its {type === "PRODUCT" ? "products" : "dishes"} stay in search.
          </p>
        </Refreshing>

        {laptop ? (
          <aside className="sticky top-6 flex flex-col gap-3.5 rounded-lg bg-surface p-5 shadow-sm">
            <h2 className="font-display text-h2">
              {editingCategory ? `Edit ${editingCategory.name}` : "Add category"}
            </h2>
            {form}
          </aside>
        ) : null}
      </div>

      {laptop ? null : (
        <Dialog
          open={editing !== undefined}
          onOpenChange={(open) => {
            if (!open) {
              setEditing(undefined);
            }
          }}
        >
          <DialogContent>
            <DialogTitle>{editingCategory ? `Edit ${editingCategory.name}` : "Add category"}</DialogTitle>
            <DialogDescription>
              {type === "PRODUCT" ? "A product category" : "A dish category"} customers can browse by.
            </DialogDescription>
            {form}
          </DialogContent>
        </Dialog>
      )}

      <Dialog
        open={removing !== undefined}
        onOpenChange={(open) => {
          if (!open) {
            setRemoving(undefined);
          }
        }}
      >
        <DialogContent>
          <DialogTitle>Delete {removing?.name}?</DialogTitle>
          <DialogDescription>
            Nothing uses this category, so it can be deleted. This can&apos;t be undone.
          </DialogDescription>
          <DialogFooter>
            <DialogClose asChild>
              <Button variant="text">Cancel</Button>
            </DialogClose>
            <Button
              variant="danger"
              busy={removing !== undefined && busyId === removing.id}
              onClick={() => {
                if (removing) {
                  void remove(removing);
                }
              }}
            >
              Delete category
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Flash message={flash} onDismiss={clearFlash} />
    </>
  );
}

/** "Can't delete Fruits — move or deactivate its 6 products first." */
function refusalText(name: string, reason: string): string {
  return `Can't delete ${name} — ${reason.charAt(0).toLowerCase()}${reason.slice(1)}.`;
}

interface CategoryListProps {
  categories: AdminCategory[];
  busyId: string | undefined;
  editingId: string | undefined;
  onReorder: (event: DragEndEvent) => void;
  onToggle: (category: AdminCategory, active: boolean) => void;
  onEdit: (category: AdminCategory) => void;
  onDelete: (category: AdminCategory) => void;
}

function CategoryList({ categories, onReorder, ...rowProps }: CategoryListProps) {
  // Screen readers hear names and places, never the IDs the list keeps.
  const nameOf = (id: UniqueIdentifier) =>
    categories.find((category) => category.id === id)?.name ?? "The category";
  const positionOf = (id: UniqueIdentifier) =>
    `position ${String(categories.findIndex((category) => category.id === id) + 1)} of ${String(categories.length)}`;
  const describe = (id: UniqueIdentifier) => `${nameOf(id)}, ${positionOf(id)}`;
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 4 } }),
    // On phones a short press starts the drag, so the page still scrolls.
    useSensor(TouchSensor, { activationConstraint: { delay: 180, tolerance: 6 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );
  return (
    <DndContext
      sensors={sensors}
      collisionDetection={closestCenter}
      onDragEnd={onReorder}
      accessibility={{
        screenReaderInstructions: {
          draggable:
            "To move a category, press space or enter on its handle, use the arrow keys, then press space or enter again. Escape cancels.",
        },
        announcements: {
          onDragStart: ({ active }) => `Picked up ${describe(active.id)}`,
          // Over its own place says nothing new, and would cut "Picked up" short.
          onDragOver: ({ active, over }) => {
            if (over?.id === active.id) {
              return undefined;
            }
            return over
              ? `${nameOf(active.id)} moved to ${positionOf(over.id)}`
              : `${nameOf(active.id)} is outside the list`;
          },
          onDragEnd: ({ active, over }) =>
            over ? `${nameOf(active.id)} dropped at ${positionOf(over.id)}` : `${nameOf(active.id)} put back`,
          onDragCancel: ({ active }) => `Moving ${nameOf(active.id)} cancelled`,
        },
      }}
    >
      <SortableContext items={categories.map(({ id }) => id)} strategy={verticalListSortingStrategy}>
        <ul className="flex flex-col rounded-lg bg-surface p-2 shadow-sm [&>li:nth-child(2)]:border-t-0">
          <li
            aria-hidden
            className="hidden grid-cols-[2.75rem_minmax(0,1fr)_9rem_4.5rem_5.5rem] items-center px-2 py-2 text-caption font-bold tracking-wide text-ink-600 uppercase md:grid"
          >
            <span />
            <span>Category</span>
            <span>Items</span>
            <span>Active</span>
            <span />
          </li>
          {categories.map((category) => (
            <CategoryRow key={category.id} category={category} {...rowProps} />
          ))}
        </ul>
      </SortableContext>
    </DndContext>
  );
}

type RowProps = Omit<CategoryListProps, "categories" | "onReorder"> & { category: AdminCategory };

function CategoryRow({ category, busyId, editingId, onToggle, onEdit, onDelete }: RowProps) {
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, transform, transition, isDragging } =
    useSortable({ id: category.id });
  const count = itemCountText(category.type, category.items);
  return (
    <li
      ref={setNodeRef}
      style={{ transform: CSS.Transform.toString(transform), transition }}
      className={cn(
        "relative flex items-center gap-2 border-t border-line-200 bg-surface px-1 py-2 first:border-t-0 md:grid md:grid-cols-[2.75rem_minmax(0,1fr)_9rem_4.5rem_5.5rem] md:px-2",
        [editingId === category.id && "rounded-md bg-brand-100", isDragging && "z-10 rounded-md shadow-md"],
      )}
    >
      <button
        ref={setActivatorNodeRef}
        type="button"
        aria-label={`Move ${category.name}`}
        className="flex size-11 shrink-0 cursor-grab touch-none items-center justify-center rounded-md text-ink-500 hover:bg-neutral-100 active:cursor-grabbing"
        {...attributes}
        {...listeners}
      >
        <GripVertical className="size-5" aria-hidden />
      </button>
      <span className="flex min-w-0 flex-1 items-center gap-3">
        <span
          aria-hidden
          className={cn(
            "hidden size-11 shrink-0 items-center justify-center rounded-md font-display text-h3 text-ink-900 md:flex",
            toneFor(category.name),
          )}
        >
          {Array.from(category.name)[0]?.toUpperCase()}
        </span>
        <span className="flex min-w-0 flex-col">
          <span className="flex flex-wrap items-center gap-x-2">
            <b className={cn("break-words", !category.active && "text-ink-600")}>{category.name}</b>
            {category.active ? null : <Chip>Hidden</Chip>}
          </span>
          <span className="text-caption text-ink-600 md:hidden">{count}</span>
        </span>
      </span>
      <span className="hidden text-caption text-ink-600 md:block">{count}</span>
      <span className="flex shrink-0 items-center">
        <Switch
          checked={category.active}
          disabled={busyId === category.id}
          onCheckedChange={(active) => {
            onToggle(category, active);
          }}
          aria-label={`Show ${category.name} to customers`}
        />
      </span>
      <span className="flex shrink-0 items-center justify-end">
        <Button
          type="button"
          variant="text"
          size="sm"
          aria-label={`Edit ${category.name}`}
          onClick={() => {
            onEdit(category);
          }}
        >
          <Pencil aria-hidden />
        </Button>
        <Button
          type="button"
          variant="text"
          size="sm"
          className="text-tomato-600 hover:text-tomato-700"
          aria-label={`Delete ${category.name}`}
          disabled={busyId === category.id}
          onClick={() => {
            onDelete(category);
          }}
        >
          <Trash2 aria-hidden />
        </Button>
      </span>
    </li>
  );
}
