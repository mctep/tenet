import { Navigate, Route, Routes } from 'react-router'
import { MapPage } from './features/map/MapPage'
import { ModulePage } from './features/module/ModulePage'
import { PrPage } from './features/pr/PrPage'
import { PullsPage } from './features/pr/PullsPage'
import { QueuePage } from './features/queue/QueuePage'
import { AppShell } from './layout/AppShell'

/**
 * Routes (HashRouter). One project at different zoom levels, and the way changes reach it:
 *   #/              Requirements: main as it is, as a map or a list (?view=list, ?req=ID; ?on=next previews picked requests, ?on=PR-43 a PR)
 *   #/m/:moduleId   One module: requirements and code (?req=ID, ?view=list|map|code, ?file=path, ?line=N, ?on=…)
 *   #/inbox         What people asked for and what was found in main's code, checked against main, to pick from
 *   #/pulls         Pull requests: open and merged
 *   #/pr/:prId      A pull request made from requirements: agents' code, checks, revisions, merge
 */
export function AppRoutes() {
  return (
    <Routes>
      <Route element={<AppShell />}>
        <Route index element={<MapPage />} />
        <Route path="m/:moduleId" element={<ModulePage />} />
        <Route path="inbox" element={<QueuePage />} />
        <Route path="next" element={<Navigate to="/inbox" replace />} />
        <Route path="requests" element={<Navigate to="/inbox" replace />} />
        <Route path="pulls" element={<PullsPage />} />
        <Route path="pr/:prId" element={<PrPage />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Route>
    </Routes>
  )
}
