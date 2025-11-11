// Only use API-based functions
export async function getAllTeams() {
  const res = await fetch("/api/teams", {
    headers: { Authorization: `Bearer ${sessionStorage.getItem("authToken")}` },
  });
  return await res.json();
}

export async function getUserTeams() {
  const res = await fetch("/api/teams/mine", {
    headers: { Authorization: `Bearer ${sessionStorage.getItem("authToken")}` },
  });
  return await res.json();
}

export async function createTeam(data: any) {
  const res = await fetch("/api/teams", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${sessionStorage.getItem("authToken")}`,
    },
    body: JSON.stringify(data),
  });
  return await res.json();
}

export async function joinTeam(teamId: string) {
  const res = await fetch(`/api/teams/${teamId}/join`, {
    method: "POST",
    headers: { Authorization: `Bearer ${sessionStorage.getItem("authToken")}` },
  });
  return await res.json();
}
