import { useMemo, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { ApiContext } from "./hooks/queries";
import { clearConnection, createApi, loadConnection, saveConnection, type Connection } from "./lib/api";
import { ConnectScreen } from "./components/ConnectScreen";
import { Workspace } from "./components/Workspace";

export function App() {
  const [connection, setConnection] = useState<Connection | null>(loadConnection);
  const api = useMemo(() => (connection ? createApi(connection) : null), [connection]);
  const qc = useQueryClient();

  if (!api || !connection) {
    return (
      <ConnectScreen
        onConnected={(c) => {
          saveConnection(c);
          setConnection(c);
        }}
      />
    );
  }

  return (
    <ApiContext value={api}>
      <Workspace
        apiUrl={connection.apiUrl}
        onDisconnect={() => {
          clearConnection();
          qc.clear();
          setConnection(null);
        }}
      />
    </ApiContext>
  );
}
