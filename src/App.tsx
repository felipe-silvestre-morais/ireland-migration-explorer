import { HashRouter, Link, Route, Routes } from 'react-router-dom';
import { AppShell } from './components/AppShell';
import About from './pages/About';
import Made from './pages/Made';
import Europe from './pages/Europe';
import Settling from './pages/Settling';
import Applying from './pages/Applying';
import { PageHead } from './pages/common';
import { CountryIndex, CountryProfile } from './pages/Country';
import Overview from './pages/Overview';
import { Arrivals, Asylum, Citizenship, LivingHere, Permits, Work } from './pages/Topics';
import './styles/global.css';

export function AppRoutes() {
  return (
    <AppShell>
      <Routes>
        <Route path="/" element={<Overview />} />
        <Route path="/arrivals" element={<Arrivals />} />
        <Route path="/permits" element={<Permits />} />
        <Route path="/work" element={<Work />} />
        <Route path="/living-here" element={<LivingHere />} />
        <Route path="/citizenship" element={<Citizenship />} />
        <Route path="/asylum" element={<Asylum />} />
        <Route path="/europe" element={<Europe />} />
        <Route path="/settling-in" element={<Settling />} />
        <Route path="/applying" element={<Applying />} />
        <Route path="/countries" element={<CountryIndex />} />
        <Route path="/countries/:iso" element={<CountryProfile />} />
        <Route path="/about" element={<About />} />
        <Route path="/how-it-was-made" element={<Made />} />
        <Route path="*" element={<><PageHead title="Page not found">That page doesn't exist.</PageHead><Link to="/">Go to the overview</Link></>} />
      </Routes>
    </AppShell>
  );
}

export default function App() {
  return (
    <HashRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
      <AppRoutes />
    </HashRouter>
  );
}
