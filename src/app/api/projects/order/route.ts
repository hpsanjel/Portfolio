import { NextResponse } from "next/server";
import mongoose from "mongoose";
import connectDB from "../../../../lib/mongoose";
import { Project } from "../../../../models";
import { ActivityLog } from "../../../../models";

// PUT /api/projects/order
export async function PUT(request: Request) {
  try {
    await connectDB();
    const body = await request.json();
    const { projectOrders } = body ?? {}; // Expecting array of { id: string, order: number }

    if (!Array.isArray(projectOrders) || projectOrders.length === 0) {
      return NextResponse.json({ message: "Invalid project orders data" }, { status: 400 });
    }

    const validOrders = projectOrders.every(
      (item: unknown): item is { id: string; order: number } =>
        typeof item === "object" &&
        item !== null &&
        typeof (item as { id?: unknown }).id === "string" &&
        mongoose.Types.ObjectId.isValid((item as { id: string }).id) &&
        typeof (item as { order?: unknown }).order === "number" &&
        Number.isFinite((item as { order: number }).order)
    );

    if (!validOrders) {
      return NextResponse.json({ message: "Invalid project order entry" }, { status: 400 });
    }

    // Update each project's order in a batch
    const updatePromises = projectOrders.map(({ id, order }: { id: string; order: number }) =>
      Project.findByIdAndUpdate(id, { order }, { returnDocument: 'after' })
    );

    const updatedProjects = await Promise.all(updatePromises);

	await ActivityLog.create({
		action: "reordered projects",
		entityType: "project",
		entityId: projectOrders.map((p: { id: string; order: number }) => p.id).join(","),
		details: `Reordered ${projectOrders.length} project(s).`,
	});

    return NextResponse.json({ 
      message: "Project orders updated successfully", 
      updatedProjects 
    });
  } catch (error) {
    console.error('Error updating project orders:', error);
    return NextResponse.json({ 
      message: "Error updating project orders", 
      error: error instanceof Error ? error.message : "Unknown error"
    }, { status: 500 });
  }
}
