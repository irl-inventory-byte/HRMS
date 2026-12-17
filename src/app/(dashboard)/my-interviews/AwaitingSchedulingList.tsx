"use client";

import Link from "next/link";

type Row = {
  id: string;
  candidate_name: string;
  position: string;
  round: number;
  confirm_token: string;
};

export default function AwaitingSchedulingList({ rows }: { rows: Row[] }) {
  return (
    <div className="tablecard" style={{ marginBottom: 24 }}>
      <table>
        <thead>
          <tr>
            <th>Candidate</th>
            <th>Role</th>
            <th>Round</th>
            <th></th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.id}>
              <td><strong>{r.candidate_name}</strong></td>
              <td>{r.position}</td>
              <td>Round {r.round}</td>
              <td>
                <Link href={`/schedule-interview/${r.confirm_token}`}>
                  <button type="button">Schedule</button>
                </Link>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}