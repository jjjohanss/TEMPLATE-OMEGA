import { Toaster } from "@/components/ui/toaster"
import { QueryClientProvider } from '@tanstack/react-query'
import { queryClientInstance } from '@/lib/query-client'
import { pagesConfig } from './pages.config'
import { BrowserRouter as Router, Route, Routes, useLocation } from 'react-router-dom';
import PageNotFound from './lib/PageNotFound';
import { AuthProvider } from '@/lib/AuthContext';
import ListingDetail from './pages/ListingDetail';
import TeamMember from './pages/TeamMember';
import Expertise from './pages/Expertise';
import PrivacyPolicy from './pages/PrivacyPolicy';
import News from './pages/News';
import NewsArticle from './pages/NewsArticle';
import NewsState from './pages/NewsState';
import IndustryInsights from './pages/IndustryInsights';
import Careers from './pages/Careers';
import ListingsByState from './pages/ListingsByState';
import ServicePage from './pages/ServicePage';
import VerifyEmail from './pages/VerifyEmail';
import ScrollToTop from './components/ScrollToTop';
import PageViewTracker from './components/PageViewTracker';
import ErrorBoundary from './components/ErrorBoundary';

const { Pages, Layout, mainPage } = pagesConfig;
const mainPageKey = mainPage ?? Object.keys(Pages)[0];
const MainPage = mainPageKey ? Pages[mainPageKey] : <></>;

const LayoutWrapper = ({ children, currentPageName }) => Layout ?
  <Layout currentPageName={currentPageName}>{children}</Layout>
  : <>{children}</>;

export const AppRoutes = () => {
  // The site's typography (.site-lux in index.css) applies to every public page;
  // the dashboard keeps its own plain styling.
  const { pathname } = useLocation();
  const siteStyle = /^\/dashboard/i.test(pathname) ? undefined : "site-lux";
  return (
    <div className={siteStyle}>
    <Routes>
      <Route path="/" element={
        <LayoutWrapper currentPageName={mainPageKey}>
          <MainPage />
        </LayoutWrapper>
      } />
      {Object.entries(Pages).map(([path, Page]) => (
        <Route
          key={path}
          path={`/${path}`}
          element={
            <LayoutWrapper currentPageName={path}>
              <Page />
            </LayoutWrapper>
          }
        />
      ))}
      <Route path="/listings/:slug" element={<ListingDetail />} />
      <Route path="/expertise" element={<Expertise />} />
      <Route path="/privacy-policy" element={<PrivacyPolicy />} />
      <Route path="/news" element={<News />} />
      <Route path="/news/state/:state" element={<NewsState />} />
      <Route path="/news/:slug" element={<NewsArticle />} />
      <Route path="/careers" element={<Careers />} />
      <Route path="/industry-insights" element={<IndustryInsights />} />
      <Route path="/listings-by-state" element={<ListingsByState />} />
      <Route path="/team/:slug" element={<TeamMember />} />
      <Route path="/services/:slug" element={<ServicePage />} />
      <Route path="/verify-email" element={<VerifyEmail />} />
      <Route path="*" element={<PageNotFound />} />
    </Routes>
    </div>
  );
};


// A crash on one page shows an error message; navigating to another page clears it.
const RoutesWithBoundary = () => {
  const { pathname } = useLocation();
  return (
    <ErrorBoundary resetKey={pathname}>
      <AppRoutes />
    </ErrorBoundary>
  );
};

function App() {

  return (
    <AuthProvider>
      <QueryClientProvider client={queryClientInstance}>
        <Router>
          <ScrollToTop />
          <PageViewTracker />
          <RoutesWithBoundary />
        </Router>
        <Toaster />
      </QueryClientProvider>
    </AuthProvider>
  )
}

export default App