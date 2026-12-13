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
import { AboutUsPage } from '@/pages/public/InfoPages';
import {
  ComplianceContactPage,
  CompliancePrivacyPage,
  ComplianceTermsPage,
  RefundPolicyPage,
} from '@/pages/public/CompliancePages';
import { LegalCentrePage } from '@/pages/public/LegalCentrePage';
import { LoginPage, RegisterPage, ResetPasswordPage } from '@/pages/public/AuthPages';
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
  NurseAvailabilityPage,
  NurseLearningPage,
  NurseReferralsPage,
  NurseRewardsPage,
} from '@/pages/nurse/NurseNetworkPages';
import {
  AdminApplicationsPage,
  AdminDashboardPage,
} from '@/pages/admin/AdminDashboardAndListPages';
import { AdminApplicationDetailPage } from '@/pages/admin/AdminApplicationDetailPage';
import { AdminDutiesPage } from '@/pages/admin/AdminDutiesPage';
import { AdminEnquiriesPage } from '@/pages/admin/AdminEnquiriesPage';
import { AdminNetworkPage } from '@/pages/admin/AdminNetworkPage';
import { ENABLE_EXTRAS } from '@/lib/features';
import NotFound from '@/pages/not-found';

function ProtectedRoute({
  component: Component,
  roles,
}: {
  component: ComponentType;
  roles: ('nurse' | 'admin' | 'clinical_reviewer')[];
}) {
  const { user, authReady } = useAuth();
  if (!authReady) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#F8F7F1] text-sm font-medium text-[#4C5D53]">
        Restoring your secure Maruti Dreamkits session...
      </div>
    );
  }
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
      <Route path="/contact" component={ComplianceContactPage} />
      <Route path="/legal">{() => <LegalCentrePage initialTab="privacy" />}</Route>
      <Route path="/privacy" component={CompliancePrivacyPage} />
      <Route path="/terms" component={ComplianceTermsPage} />
      <Route path="/refund-policy" component={RefundPolicyPage} />
      <Route path="/register" component={RegisterPage} />
      <Route path="/login" component={LoginPage} />
      <Route path="/reset-password" component={ResetPasswordPage} />

      {/* Nurse Portal Routes (Launch Scope) */}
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
      <Route path="/nurse/notifications">{() => <ProtectedRoute roles={['nurse']} component={NurseNotificationsPage} />}</Route>
      <Route path="/nurse/help">{() => <ProtectedRoute roles={['nurse']} component={NurseHelpPage} />}</Route>
      <Route path="/nurse/privacy-settings">{() => <ProtectedRoute roles={['nurse']} component={NursePrivacySettingsPage} />}</Route>

      {/* Phase 7 Extras — Hidden when ENABLE_EXTRAS=false */}
      <Route path="/nurse/availability">
        {() =>
          ENABLE_EXTRAS ? (
            <ProtectedRoute roles={['nurse']} component={NurseAvailabilityPage} />
          ) : (
            <Redirect to="/nurse/dashboard" />
          )
        }
      </Route>
      <Route path="/nurse/rewards">
        {() =>
          ENABLE_EXTRAS ? (
            <ProtectedRoute roles={['nurse']} component={NurseRewardsPage} />
          ) : (
            <Redirect to="/nurse/dashboard" />
          )
        }
      </Route>
      <Route path="/nurse/referrals">
        {() =>
          ENABLE_EXTRAS ? (
            <ProtectedRoute roles={['nurse']} component={NurseReferralsPage} />
          ) : (
            <Redirect to="/nurse/dashboard" />
          )
        }
      </Route>
      <Route path="/nurse/learning">
        {() =>
          ENABLE_EXTRAS ? (
            <ProtectedRoute roles={['nurse']} component={NurseLearningPage} />
          ) : (
            <Redirect to="/nurse/dashboard" />
          )
        }
      </Route>
      <Route path="/nurse/community">
        {() =>
          ENABLE_EXTRAS ? (
            <ProtectedRoute roles={['nurse']} component={NurseCommunityPage} />
          ) : (
            <Redirect to="/nurse/dashboard" />
          )
        }
      </Route>

      {/* Admin & Clinical Reviewer Portal Routes */}
      <Route path="/admin/dashboard">{() => <ProtectedRoute roles={['admin', 'clinical_reviewer']} component={AdminDashboardPage} />}</Route>
      <Route path="/admin/applications">{() => <ProtectedRoute roles={['admin', 'clinical_reviewer']} component={AdminApplicationsPage} />}</Route>
      <Route path="/admin/applications/:userId">{() => <ProtectedRoute roles={['admin', 'clinical_reviewer']} component={AdminApplicationDetailPage} />}</Route>
      <Route path="/admin/duties">{() => <ProtectedRoute roles={['admin', 'clinical_reviewer']} component={AdminDutiesPage} />}</Route>
      <Route path="/admin/assignments/:assignmentId">{() => <ProtectedRoute roles={['admin', 'clinical_reviewer']} component={AssignmentCareWorkspacePage} />}</Route>
      <Route path="/admin/enquiries">{() => <ProtectedRoute roles={['admin']} component={AdminEnquiriesPage} />}</Route>
      <Route path="/admin/network">
        {() =>
          ENABLE_EXTRAS ? (
            <ProtectedRoute roles={['admin', 'clinical_reviewer']} component={AdminNetworkPage} />
          ) : (
            <Redirect to="/admin/dashboard" />
          )
        }
      </Route>
      <Route path="/admin/community">
        {() =>
          ENABLE_EXTRAS ? (
            <ProtectedRoute roles={['admin', 'clinical_reviewer']} component={NurseCommunityPage} />
          ) : (
            <Redirect to="/admin/dashboard" />
          )
        }
      </Route>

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
