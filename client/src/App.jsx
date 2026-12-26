import React from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import ProtectedRoute from './components/ProtectedRoute.jsx';
import Layout from './components/Layout.jsx';

import LoginPage from './pages/LoginPage.jsx';
import QrLookupPage from './pages/QrLookupPage.jsx';
import DashboardPage from './pages/DashboardPage.jsx';
import ChemicalInventoryPage from './pages/ChemicalInventoryPage.jsx';
import SdsManagementPage from './pages/SdsManagementPage.jsx';
import QrCodeAccessPage from './pages/QrCodeAccessPage.jsx';
import RiskAssessmentPage from './pages/RiskAssessmentPage.jsx';
import IndustrialHygienePage from './pages/IndustrialHygienePage.jsx';
import PpePage from './pages/PpePage.jsx';
import ReportsPage from './pages/ReportsPage.jsx';
import AdministrationPage from './pages/AdministrationPage.jsx';

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route path="/qr/:token" element={<QrLookupPage />} />

      <Route
        element={
          <ProtectedRoute>
            <Layout />
          </ProtectedRoute>
        }
      >
        <Route path="/" element={<DashboardPage />} />
        <Route path="/inventory" element={<ChemicalInventoryPage />} />
        <Route path="/sds" element={<SdsManagementPage />} />
        <Route path="/qr-codes" element={<QrCodeAccessPage />} />
        <Route path="/risk-assessment" element={<RiskAssessmentPage />} />
        <Route path="/industrial-hygiene" element={<IndustrialHygienePage />} />
        <Route path="/ppe" element={<PpePage />} />
        <Route path="/reports" element={<ReportsPage />} />
        <Route path="/administration" element={<AdministrationPage />} />
      </Route>

      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
