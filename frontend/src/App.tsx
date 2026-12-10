import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { AppShell } from "./components/layout/AppShell";
import { SessionProvider } from "./context/SessionContext";
import { WorkbenchProvider } from "./context/WorkbenchContext";
import { OverviewPage } from "./pages/OverviewPage";
import { TeacherPage } from "./pages/TeacherPage";
import { Ch0203DescriptiveLab } from "./pages/labs/Ch0203DescriptiveLab";
import { Ch04NormalLab } from "./pages/labs/Ch04NormalLab";
import { Ch05TTestLab } from "./pages/labs/Ch05TTestLab";
import { Ch06AnovaLab } from "./pages/labs/Ch06AnovaLab";
import { Ch0708CorrRegLab } from "./pages/labs/Ch0708CorrRegLab";
import { Ch1012AncovaLab } from "./pages/labs/Ch1012AncovaLab";

export default function App() {
  return (
    <WorkbenchProvider>
      <SessionProvider>
        <BrowserRouter>
          <AppShell>
            <Routes>
              <Route path="/" element={<OverviewPage />} />
              <Route path="/labs/ch02-03" element={<Ch0203DescriptiveLab />} />
              <Route path="/labs/ch04" element={<Ch04NormalLab />} />
              <Route path="/labs/ch05" element={<Ch05TTestLab />} />
              <Route path="/labs/ch06" element={<Ch06AnovaLab />} />
              <Route path="/labs/ch07-08" element={<Ch0708CorrRegLab />} />
              <Route path="/labs/ch10-12" element={<Ch1012AncovaLab />} />
              <Route path="/teacher" element={<TeacherPage />} />
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </AppShell>
        </BrowserRouter>
      </SessionProvider>
    </WorkbenchProvider>
  );
}
