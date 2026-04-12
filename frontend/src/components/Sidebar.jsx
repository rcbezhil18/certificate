import { motion } from "framer-motion";
import { FileImage, FileSpreadsheet, Layers, Settings } from "lucide-react";

const items = [
  { icon: FileImage, label: "Templates" },
  { icon: FileSpreadsheet, label: "Upload Excel" },
  { icon: Layers, label: "Assets" },
  { icon: Settings, label: "Settings" },
];

export default function Sidebar({ darkMode, setDarkMode, activeTab, setActiveTab }) {
  return (
    <aside className="glass p-5">
      <h1 className="mb-5 text-xl font-semibold">Smart Certify Pro</h1>
      <div className="space-y-2">
        {items.map((it) => (
          <motion.button
            whileHover={{ scale: 1.02, x: 4 }}
            key={it.label}
            onClick={() =>
              setActiveTab(
                it.label === "Templates"
                  ? "templates"
                  : it.label === "Upload Excel"
                    ? "excel"
                    : it.label === "Assets"
                      ? "assets"
                      : "settings"
              )
            }
            className={`flex w-full items-center gap-3 rounded-xl border px-3 py-2 text-left transition ${
              (activeTab === "templates" && it.label === "Templates") ||
              (activeTab === "excel" && it.label === "Upload Excel") ||
              (activeTab === "assets" && it.label === "Assets") ||
              (activeTab === "settings" && it.label === "Settings")
                ? "border-indigo-300/60 bg-indigo-500/20"
                : "border-white/10 bg-white/5"
            }`}
          >
            <it.icon size={16} /> {it.label}
          </motion.button>
        ))}
      </div>
      <button
        onClick={() => setDarkMode(!darkMode)}
        className="mt-6 w-full rounded-xl bg-gradient-to-r from-purple-500 via-blue-500 to-pink-500 px-3 py-2 text-sm font-medium text-white hover:opacity-90"
      >
        Switch to {darkMode ? "Light" : "Dark"} Mode
      </button>
    </aside>
  );
}
