import { RouterProvider } from 'react-router';
import { IconTooltips } from './components/common/IconTooltips';
import { createAppRouter } from './router';
import { registerTrackingLoader } from './tracking/tracert';
import { appBasePath } from './utils/basePath';

registerTrackingLoader(() => import('./tracking/tracert-client'));

let appRouter: ReturnType<typeof createAppRouter> | null = null;

function getAppRouter() {
  if (!appRouter) {
    appRouter = createAppRouter(appBasePath || undefined);
  }
  return appRouter;
}

export function App() {
  return (
    <>
      <RouterProvider router={getAppRouter()} />
      <IconTooltips />
    </>
  );
}

export default App;
