import { NextResponse } from "next/server";
import { fetchDogovoryWithSmeta } from "@/app/comand/get_single_smeta";
import { analyzeAndAggregate } from "@/app/comand/analyze_smeta";

export async function GET() {
  try {
    console.log("API: Starting to fetch dogovory with smeta...");
    const dogovoryData = await fetchDogovoryWithSmeta();
    console.log(`API: Fetched ${dogovoryData.length} dogovory.`);

    console.log("API: Starting to analyze and aggregate data...");
    const csvContent = analyzeAndAggregate(dogovoryData);
    console.log("API: Analysis complete. Sending CSV response.");

    return new NextResponse(csvContent, {
      status: 200,
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition":
          'attachment; filename="svodnaya_smeta_report_FINAL.csv"',
      },
    });
  } catch (error) {
    console.error("API Error:", error);
    return new NextResponse(
      JSON.stringify({
        error: "Failed to generate report",
        details: error.message,
      }),
      {
        status: 500,
        headers: {
          "Content-Type": "application/json",
        },
      },
    );
  }
}
