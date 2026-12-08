import type { ComponentType } from 'react';
import { Redirect, Route, Switch } from 'wouter';
import { ErrorBoundary } from '@/components/error-boundary';
import { AuthProvider, useAuth } from '@/context/auth-context';
import { LanguageProvider } from '@/context/language-context';
import {
  DocumentsRequiredPage,
  HowItWorksPage,
  WelcomePage,
} from '@/pages/public/LandingPages';
import { HomecareServicesPage } from '@/pages/public/HomecareServicesPage';
import {
  AboutUsPage,
  ContactHelpPage,
} from '@/pages/public/InfoPages';
import { LegalCentrePage } from '@/pages/public/LegalCentrePage';
import { LoginPage, RegisterPage } from '@/pages/public/AuthPages';
import { NurseDashboardPage } from '@/pages/nurse/NurseDashboardPage';
import { NursePrivacySettingsPage } from '@/pages/nurse/NursePrivacySettingsPage';
import { NurseProfilePage } from '@/pages/nurse/NurseProfilePage';
import {
  NurseDocumentsPage,
  NursePolicePage,
  NurseReviewSubmitPage,
  NurseScreeningPage,
} from '@/pages/nurse/NurseVerificationPages';
import {
  NurseDutiesPage,
  NurseVerifiedBadgePage,
} from '@/pages/nurse/NurseBadgeAndDutiesPages';
import {
  AssignmentCareWorkspacePage,
  NurseAssignmentsPage,
} from '@/pages/nurse/NurseAssignmentsPages';
import {
  NurseCommunityPage,
  NurseHelpPage,
  NurseNotificationsPage,
} from '@/pages/nurse/NurseCommunityAndSupportPages';
import {
  AdminApplicationsPage,
  AdminDashboardPage,
} from '@/pages/admin/AdminDashboardAndListPages';
import { AdminApplicationDetailPage } from '@/pages/admin/AdminApplicationDetailPage';
import { AdminDutiesPage } from '@/pages/admin/AdminDutiesPage';
import { AdminEnquiriesPage } from '@/pages/admin/AdminEnquiriesPage';
import NotFound from '@/pages/not-found';

function ProtectedRoute({
  component: Component,
  roles,
}: {
  component: ComponentType;
  roles: ('nurse' | 'admin' | 'clinical_reviewer')[];
}) {
  const { user } = useAuth();
  if (!user) return <Redirect to="/login" />;
  if (!roles.includes(user.role)) {
    return (
      <Redirect
        to={user.role === 'admin' || user.role === 'clinical_reviewer' ? '/admin/dashboard' : '/nurse/dashboard'}
      />
    );
  }
  return <Component />;
}

function AppRoutes() {
  return (
    <Switch>
      {/* Public Routes */}
      <Route path="/" component={WelcomePage} />
      <Route path="/how-it-works" component={HowItWorksPage} />
      <Route path="/documents-required" component={DocumentsRequiredPage} />
      <Route path="/homecare-services" component={HomecareServicesPage} />
      <Route path="/about" component={AboutUsPage} />
      <Route path="/contact" component={ContactHelpPage} />
      <Route path="/legal">{() => <LegalCentrePage initialTab="privacy" />}</Route>
      <Route path="/privacy">{() => <LegalCentrePage initialTab="privacy" />}</Route>
      <Route path="/terms">{() => <LegalCentrePage initialTab="terms" />}</Route>
      <Route path="/register" component={RegisterPage} />
      <Route path="/login" component={LoginPage} />

      {/* Nurse Portal Routes */}
      <Route path="/nurse/dashboard">{() => <ProtectedRoute roles={['nurse']} component={NurseDashboardPage} />}</Route>
      <Route path="/nurse/profile">{() => <ProtectedRoute roles={['nurse']} component={NurseProfilePage} />}</Route>
      <Route path="/nurse/documents">{() => <ProtectedRoute roles={['nurse']} component={NurseDocumentsPage} />}</Route>
      <Route path="/nurse/police-verification">{() => <ProtectedRoute roles={['nurse']} component={NursePolicePage} />}</Route>
      <Route path="/nurse/screening">{() => <ProtectedRoute roles={['nurse']} component={NurseScreeningPage} />}</Route>
      <Route path="/nurse/review-submit">{() => <ProtectedRoute roles={['nurse']} component={NurseReviewSubmitPage} />}</Route>
      <Route path="/nurse/verified-badge">{() => <ProtectedRoute roles={['nurse']} component={NurseVerifiedBadgePage} />}</Route>
      <Route path="/nurse/duties">{() => <ProtectedRoute roles={['nurse']} component={NurseDutiesPage} />}</Route>
      <Route path="/nurse/assignments">{() => <ProtectedRoute roles={['nurse']} component={NurseAssignmentsPage} />}</Route>
      <Route path="/nurse/assignments/:assignmentId">{() => <ProtectedRoute roles={['nurse']} component={AssignmentCareWorkspacePage} />}</Route>
      <Route path="/nurse/community">{() => <ProtectedRoute roles={['nurse']} component={NurseCommunityPage} />}</Route>
      <Route path="/nurse/notifications">{() => <ProtectedRoute roles={['nurse']} component={NurseNotificationsPage} />}</Route>
      <Route path="/nurse/help">{() => <ProtectedRoute roles={['nurse']} component={NurseHelpPage} />}</Route>
      <Route path="/nurse/privacy-settings">{() => <ProtectedRoute roles={['nurse']} component={NursePrivacySettingsPage} />}</Route>

      {/* Admin & Clinical Reviewer Portal Routes */}
      <Route path="/admin/dashboard">{() => <ProtectedRoute roles={['admin', 'clinical_reviewer']} component={AdminDashboardPage} />}</Route>
      <Route path="/admin/applications">{() => <ProtectedRoute roles={['admin', 'clinical_reviewer']} component={AdminApplicationsPage} />}</Route>
      <Route path="/admin/applications/:userId">{() => <ProtectedRoute roles={['admin', 'clinical_reviewer']} component={AdminApplicationDetailPage} />}</Route>
      <Route path="/admin/duties">{() => <ProtectedRoute roles={['admin', 'clinical_reviewer']} component={AdminDutiesPage} />}</Route>
      <Route path="/admin/assignments/:assignmentId">{() => <ProtectedRoute roles={['admin', 'clinical_reviewer']} component={AssignmentCareWorkspacePage} />}</Route>
      <Route path="/admin/enquiries">{() => <ProtectedRoute roles={['admin']} component={AdminEnquiriesPage} />}</Route>
      <Route path="/admin/community">{() => <ProtectedRoute roles={['admin', 'clinical_reviewer']} component={NurseCommunityPage} />}</Route>

      <Route component={NotFound} />
    </Switch>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <LanguageProvider>
        <AuthProvider>
          <AppRoutes />
        </AuthProvider>
      </LanguageProvider>
    </ErrorBoundary>
  );
}
