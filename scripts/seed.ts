import connectDB from "../lib/db";
import "@/lib/models";
import { Board, Column, JobApplication } from "@/lib/models";
import { ORDER_GAP, slugify } from "../lib/ordering";
import { SAMPLE_JOBS_BY_COLUMN } from "../lib/sample-data";

const USER_ID = process.env.SEED_USER_ID;

async function seed() {
  if (!USER_ID) {
    console.error("❌ Error: SEED_USER_ID environment variable is required");
    console.log("Usage: SEED_USER_ID=your-user-id pnpm seed:jobs");
    process.exit(1);
  }

  try {
    console.log("🌱 Starting seed process...");
    console.log(`📋 Seeding data for user ID: ${USER_ID}`);

    await connectDB();
    console.log("✅ Connected to database");

    // Find the user's board
    let board = await Board.findOne({ userId: USER_ID, name: "Job Hunt" });

    if (!board) {
      console.log("⚠️  Board not found. Creating board...");
      const { initializeUserBoard } = await import("../lib/init-user-board");
      board = await initializeUserBoard(USER_ID);
      console.log("✅ Board created");
    } else {
      console.log("✅ Board found");
    }

    // Get all columns
    const columns = await Column.find({ boardId: board._id }).sort({
      order: 1,
    });
    console.log(`✅ Found ${columns.length} columns`);

    if (columns.length === 0) {
      console.error(
        "❌ No columns found. Please ensure the board has default columns."
      );
      process.exit(1);
    }

    // Map column names to column IDs
    const columnMap: Record<string, string> = {};
    columns.forEach((col) => {
      columnMap[col.name] = col._id.toString();
    });

    // Clear existing job applications for this user
    const existingJobs = await JobApplication.find({ userId: USER_ID });
    if (existingJobs.length > 0) {
      console.log(
        `🗑️  Deleting ${existingJobs.length} existing job applications...`
      );
      await JobApplication.deleteMany({ userId: USER_ID });
    }

    // Always reset column references before re-seeding
    for (const column of columns) {
      column.jobApplications = [];
      await column.save();
    }

    // Collect all jobs and batch insert in a single round trip
    const applicationsToCreate = [];

    for (const [columnName, jobs] of Object.entries(
      SAMPLE_JOBS_BY_COLUMN
    )) {
      const columnId = columnMap[columnName];
      if (!columnId) {
        console.warn(`⚠️  Column "${columnName}" not found, skipping...`);
        continue;
      }

      for (let i = 0; i < jobs.length; i++) {
        const jobData = jobs[i];
        applicationsToCreate.push({
          company: jobData.company,
          position: jobData.position,
          location: jobData.location,
          tags: jobData.tags,
          description: jobData.description,
          jobUrl: jobData.jobUrl,
          salary: jobData.salary,
          columnId,
          boardId: board._id,
          userId: USER_ID,
          status: slugify(columnName),
          order: i * ORDER_GAP,
        });
      }
    }

    const createdApplications =
      await JobApplication.insertMany(applicationsToCreate);

    // Attach created applications to their columns
    for (const column of columns) {
      const columnApps = createdApplications.filter(
        (app) => app.columnId.toString() === column._id.toString()
      );
      column.jobApplications = columnApps.map((app) => app._id);
      await column.save();
      if (columnApps.length > 0) {
        console.log(
          `✅ Added ${columnApps.length} jobs to "${column.name}" column`
        );
      }
    }

    const totalCreated = createdApplications.length;

    console.log(`\n🎉 Seed completed successfully!`);
    console.log(`📊 Created ${totalCreated} job applications`);
    console.log(`📋 Board: ${board.name}`);
    console.log(`👤 User ID: ${USER_ID}`);

    process.exit(0);
  } catch (error) {
    console.error("❌ Error seeding database:", error);
    process.exit(1);
  }
}

seed();
