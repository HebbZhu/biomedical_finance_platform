import { runSubsystemSyncForAllTenants } from "../server/services/subsystem-sync";

async function main() {
  const summaries = await runSubsystemSyncForAllTenants("manual");
  const totals = summaries.reduce(
    (acc, item) => {
      acc.tenants += 1;
      acc.industryHotspots += item.industryHotspots;
      acc.techTracks += item.techTracks;
      acc.capitalFlowEvents += item.capitalFlowEvents;
      acc.graphNodes += item.graphNodes;
      acc.graphEdges += item.graphEdges;
      acc.companyScores += item.companyScores;
      acc.monitoredCompanies += item.monitoredCompanies;
      acc.riskEvents += item.riskEvents;
      acc.investmentProjects += item.investmentProjects;
      return acc;
    },
    {
      tenants: 0,
      industryHotspots: 0,
      techTracks: 0,
      capitalFlowEvents: 0,
      graphNodes: 0,
      graphEdges: 0,
      companyScores: 0,
      monitoredCompanies: 0,
      riskEvents: 0,
      investmentProjects: 0,
    },
  );

  console.log(
    JSON.stringify(
      {
        success: true,
        totals,
        summaries,
      },
      null,
      2,
    ),
  );
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error(
      JSON.stringify(
        {
          success: false,
          error: error instanceof Error ? error.message : String(error),
        },
        null,
        2,
      ),
    );
    process.exit(1);
  });
