import { NavBar } from "@/components/NavBar";
import { useGlobalErrors } from "@/hooks/useGlobalErrors";
import { GalleryScreen } from "@/screens/GalleryScreen";
import { LogsScreen } from "@/screens/LogsScreen";
import { MainScreen } from "@/screens/MainScreen";
import "./App.css";

export default function App() {
  useGlobalErrors();

  return (
    <div className="app-shell">
      <NavBar />
      <main className="app-main">
        <MainScreen />
        <GalleryScreen />
        <LogsScreen />
      </main>
    </div>
  );
}
