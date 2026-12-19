import { lazy, Suspense } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { ScrollToTop } from '@/components/scroll-to-top';
import { Loader2 } from 'lucide-react';
import { Toaster } from '@/components/ui/sonner';
import { AuthProvider } from '@/components/providers/auth-provider';
import Home from '@/pages/index';
import AppLayout from '@/pages/app-layout';

const Login = lazy(() => import('@/pages/login'));
const Register = lazy(() => import('@/pages/register'));
const Onboarding = lazy(() => import('@/pages/onboarding'));
const Admin = lazy(() => import('@/pages/admin'));
const Integritet = lazy(() => import('@/pages/integritet'));
const Dashboard = lazy(() => import('@/pages/app'));
const Mat = lazy(() => import('@/pages/app-mat'));
const MatSok = lazy(() => import('@/pages/app-mat-sok'));
const MatSkanna = lazy(() => import('@/pages/app-mat-skanna'));
const MatSparade = lazy(() => import('@/pages/app-mat-sparade'));
const MatSparadeDetail = lazy(() => import('@/pages/app-mat-sparade-detail'));
const Upplagg = lazy(() => import('@/pages/app-upplagg'));
const Profil = lazy(() => import('@/pages/app-profil'));
const Recept = lazy(() => import('@/pages/app-recept'));
const ReceptDetail = lazy(() => import('@/pages/app-recept-detail'));
const Traning = lazy(() => import('@/pages/app-traning'));
const TraningUte = lazy(() => import('@/pages/app-traning-ute'));
const TraningGuidat = lazy(() => import('@/pages/app-traning-guidat'));
const TraningPass = lazy(() => import('@/pages/app-traning-pass'));
const Utveckling = lazy(() => import('@/pages/app-utveckling'));
const Somn = lazy(() => import('@/pages/app-somn'));
const SomnNatt = lazy(() => import('@/pages/app-somn-natt'));
const Livsstil = lazy(() => import('@/pages/app-livsstil'));
const AlarmList = lazy(() => import('@/pages/app-larm'));
const AlarmRinger = lazy(() => import('@/pages/app-larm-ringer'));
const AlarmRuntime = lazy(() => import('@/components/alarm/alarm-runtime'));
const AlarmLink = lazy(() => import('@/components/alarm/alarm-link'));
const Plan = lazy(() => import('@/pages/app-plan'));
const Coach = lazy(() => import('@/pages/app-coach'));

function PageLoader() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-background">
      <Loader2 className="h-8 w-8 animate-spin text-primary" />
    </div>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <ScrollToTop />
      <Suspense fallback={null}><AlarmRuntime /></Suspense>
      <AuthProvider>
        <Suspense fallback={<PageLoader />}>
          <Routes>
            <Route path="/" element={<Home />} />
            <Route path="/login" element={<Login />} />
            <Route path="/register" element={<Register />} />
            <Route path="/onboarding" element={<Onboarding />} />
            <Route path="/admin" element={<Admin />} />
            <Route path="/integritet" element={<Integritet />} />
            <Route path="/app/larm/ringer" element={<AlarmRinger />} />
            <Route path="/app" element={<AppLayout />}>
              <Route index element={<Dashboard />} />
              <Route path="mat" element={<Mat />} />
              <Route path="mat/sok" element={<MatSok />} />
              <Route path="mat/skanna" element={<MatSkanna />} />
              <Route path="mat/sparade" element={<MatSparade />} />
              <Route path="mat/sparade/:id" element={<MatSparadeDetail />} />
              <Route path="upplagg" element={<Upplagg />} />
              <Route path="profil" element={<Profil />} />
              <Route path="recept" element={<Recept />} />
              <Route path="recept/:id" element={<ReceptDetail />} />
              <Route path="traning" element={<Traning />} />
              <Route path="traning/ute" element={<TraningUte />} />
              <Route path="traning/guidat" element={<TraningGuidat />} />
              <Route path="traning/pass" element={<TraningPass />} />
              <Route path="plan" element={<Plan />} />
              <Route path="coach" element={<Coach />} />
              <Route path="utveckling" element={<Utveckling />} />
              <Route path="framsteg" element={<Utveckling />} />
              <Route path="somn" element={<Somn />} />
              <Route path="somn/natt" element={<SomnNatt />} />
              <Route path="livsstil" element={<><Livsstil /><AlarmLink /></>} />
              <Route path="larm" element={<AlarmList />} />
            </Route>
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </Suspense>
        <Toaster position="top-center" />
      </AuthProvider>
    </BrowserRouter>
  );
}
