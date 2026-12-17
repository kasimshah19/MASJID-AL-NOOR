import { RouterProvider } from 'react-router-dom';
import ErrorBoundary from './components/common/ErrorBoundary.jsx';
import router from './routes/index.jsx';

/**
 * Root application component wrapping global error boundary and data router.
 */
const App = () => {
  return (
    <ErrorBoundary>
      <RouterProvider router={router} />
    </ErrorBoundary>
  );
};

export default App;
