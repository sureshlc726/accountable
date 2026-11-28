import { useState } from "react";
import { Outlet, useLocation } from "react-router";
import { DealForm } from "../features/deals/DealForm";
import { TopBar } from "./TopBar";

export function AppShell() {
  const [addingDeal, setAddingDeal] = useState(false);
  // The board uses the whole window width, as in the mockup; other pages stop at 1600px.
  const wide = useLocation().pathname.startsWith("/pipeline");
  return (
    <>
      <TopBar onAddDeal={() => setAddingDeal(true)} />
      <main
        style={{
          padding: "28px 24px 48px",
          display: "flex",
          flexDirection: "column",
          gap: 18,
          maxWidth: wide ? "none" : 1600,
          margin: "0 auto",
        }}
      >
        <Outlet />
      </main>
      {addingDeal && <DealForm open onOpenChange={setAddingDeal} />}
    </>
  );
}
