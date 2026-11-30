import { useEffect } from "react";
import { AnimatePresence, motion } from "motion/react";
import { useProjects } from "../hooks/queries";
import { useHashRoute } from "../hooks/useHashRoute";
import { Sidebar } from "./Sidebar";
import { ProjectView } from "./ProjectView";
import { EmptyState } from "./EmptyState";

interface WorkspaceProps {
  apiUrl: string;
  onDisconnect: () => void;
}

export function Workspace({ apiUrl, onDisconnect }: WorkspaceProps) {
  const { data: projects, isLoading, error } = useProjects();
  const [route, navigate] = useHashRoute();

  // Land on the first project when none is selected (or the selected one no longer exists).
  useEffect(() => {
    if (!projects?.length) return;
    if (!route.project || !projects.some((p) => p.key === route.project)) {
      navigate({ project: projects[0]!.key, item: null });
    }
  }, [projects, route.project, navigate]);

  const project = projects?.find((p) => p.key === route.project) ?? null;

  return (
    <div className="flex h-dvh overflow-hidden">
      <Sidebar
        projects={projects ?? []}
        loading={isLoading}
        activeKey={route.project}
        apiUrl={apiUrl}
        onSelect={(key) => navigate({ project: key, item: null })}
        onDisconnect={onDisconnect}
      />
      <main className="min-w-0 flex-1">
        {error ? (
          <EmptyState
            title="Can't load projects"
            body={error instanceof Error ? error.message : "Unknown error"}
            action={{ label: "Change connection", onClick: onDisconnect }}
          />
        ) : !isLoading && projects?.length === 0 ? (
          <EmptyState title="No projects yet" body="Create one from the sidebar, or with `projectboard init --project KEY --create` in a repo." />
        ) : (
          <AnimatePresence mode="wait">
            {project && (
              <motion.div
                key={project.key}
                className="h-full"
                initial={{ opacity: 0, x: 12 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -12 }}
                transition={{ duration: 0.18 }}
              >
                <ProjectView
                  project={project}
                  openItem={route.item}
                  onOpenItem={(n) => navigate({ project: project.key, item: n })}
                />
              </motion.div>
            )}
          </AnimatePresence>
        )}
      </main>
    </div>
  );
}
