import { NextResponse } from "next/server";
import { ZodError } from "zod";
import { Prisma } from "@prisma/client";

export class AppError extends Error {
  public readonly statusCode: number;
  public readonly code: string;
  public readonly details?: unknown;

  constructor(
    message: string,
    statusCode: number = 400,
    code: string = "BAD_REQUEST",
    details?: unknown
  ) {
    super(message);
    this.name = "AppError";
    this.statusCode = statusCode;
    this.code = code;
    this.details = details;
  }
}

export function ok<T>(data: T, status: number = 200) {
  return NextResponse.json({ data }, { status });
}

export function created<T>(data: T) {
  return NextResponse.json({ data }, { status: 201 });
}

export function noContent() {
  return new NextResponse(null, { status: 204 });
}

export function errorResponse(
  message: string,
  status: number = 400,
  code: string = "ERROR",
  details?: unknown
) {
  return NextResponse.json(
    {
      error: {
        code,
        message,
        ...(details !== undefined ? { details } : {}),
      },
    },
    { status }
  );
}

export function handleApiError(err: unknown) {
  if (err instanceof AppError) {
    return errorResponse(err.message, err.statusCode, err.code, err.details);
  }

  if (err instanceof ZodError) {
    const fieldErrors = err.flatten().fieldErrors;
    return errorResponse(
      "Validation failed. Please check your input.",
      422,
      "VALIDATION_ERROR",
      fieldErrors
    );
  }

  if (err instanceof Prisma.PrismaClientKnownRequestError) {
    if (err.code === "P2002") {
      return errorResponse(
        "A record with this unique value already exists.",
        409,
        "CONFLICT"
      );
    }
    if (err.code === "P2025") {
      return errorResponse("The requested resource was not found.", 404, "NOT_FOUND");
    }
    if (err.code === "P2003") {
      return errorResponse(
        "Referenced resource does not exist.",
        400,
        "FOREIGN_KEY_ERROR"
      );
    }
  }

  if (err instanceof SyntaxError) {
    return errorResponse("Invalid JSON payload.", 400, "INVALID_JSON");
  }

  console.error("[API Error]", err);
  return errorResponse(
    "An unexpected server error occurred.",
    500,
    "INTERNAL_SERVER_ERROR"
  );
}
