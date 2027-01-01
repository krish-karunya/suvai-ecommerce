"use client";

import { catchError } from "next/error";

import type { ReactNode } from "react";

/**
 * Shows `fallback` when its content fails. For parts of the page frame, such as the shop's
 * status: without them the rest of the page still works.
 */
export const FallbackOnError = catchError(({ fallback }: { fallback: ReactNode }) => fallback);
