import { useState, useEffect } from "react";
import { invoke } from "@tauri-apps/api/core";
import { toast } from "sonner";
import { useTranslation } from "react-i18next";
import { useQueryClient } from "@tanstack/react-query";
import { providersApi } from "./lib/api/providers";
import { useProxyStatus } from "./hooks/useProxyStatus";
import type { Provider } from "./types";
import { Rocket, Check, Loader2 } from "lucide-react";

export default function OpenCodexApp() {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const { startProxyServer, setTakeoverForApp, isRunning, checkTakeoverActive, checkRunning } = useProxyStatus();
  
  const [modelType, setModelType] = useState<string>("deepseek");
  const [apiKey, setApiKey] = useState("");
  const [isStarting, setIsStarting] = useState(false);
  const [proxyReady, setProxyReady] = useState(false);

  useEffect(() => {
    const init = async () => {
      const running = await checkRunning();
      if (!running) {
        try {
          await startProxyServer();
          setProxyReady(true);
        } catch (e) {
          console.error("Failed to start proxy server", e);
        }
      } else {
        setProxyReady(true);
      }
    };
    init();
  }, [checkRunning, startProxyServer]);

  const handleStart = async () => {
    if (!apiKey) {
      toast.error("请输入 API Key");
      return;
    }

    setIsStarting(true);
    try {
      // 1. Create provider object
      let baseUrl = "";
      if (modelType === "deepseek") baseUrl = "https://api.deepseek.com/v1";
      else if (modelType === "kimi") baseUrl = "https://api.moonshot.cn/v1";
      else if (modelType === "minimax") baseUrl = "https://api.minimax.chat/v1";
      else baseUrl = "https://api.deepseek.com/v1";

      const providerId = `opencodex-${modelType}-${Date.now()}`;
      
      const newProvider: Provider = {
        id: providerId,
        name: `${modelType.toUpperCase()} (Open-Codex)`,
        settingsConfig: {
          auth: {
            "OPENAI_API_KEY": apiKey
          },
          config: `model_provider = "${providerId}"\n\n[model_providers.${providerId}]\nbase_url = "${baseUrl}"\nwire_api = "responses"\nrequires_openai_auth = true\n`
        },
        category: "AI Service",
        inFailoverQueue: false,
      };

      // 2. Add provider
      await providersApi.add(newProvider, "codex", true);
      
      // 3. Switch to provider
      await providersApi.switch(providerId, "codex");

      // 4. Ensure Proxy Takeover is enabled for Codex
      await setTakeoverForApp({ appType: "codex", enabled: true });

      // 5. Open Terminal
      await providersApi.openTerminal(providerId, "codex");

      toast.success("启动成功！现在可以去使用 Codex 了。");
    } catch (error: any) {
      toast.error(`启动失败: ${error?.message || error}`);
    } finally {
      setIsStarting(false);
    }
  };

  return (
    <div className="flex flex-col items-center justify-center min-h-screen bg-[#0f1115] text-white p-6 font-sans">
      <div className="w-full max-w-md bg-[#161b22] border border-[#30363d] rounded-2xl shadow-2xl overflow-hidden relative">
        {/* Header */}
        <div className="p-6 pb-4 border-b border-[#30363d] flex flex-col items-center">
          <div className="w-16 h-16 bg-blue-600 rounded-xl flex items-center justify-center shadow-lg mb-4">
            <Rocket className="w-8 h-8 text-white" />
          </div>
          <h1 className="text-2xl font-bold tracking-tight mb-1">Open-Codex</h1>
          <p className="text-[#8b949e] text-sm text-center">国产大模型一键直连 Codex 助手</p>
        </div>

        {/* Content */}
        <div className="p-6 space-y-5">
          {/* Status Indicator */}
          <div className="flex items-center justify-center space-x-2 bg-[#0d1117] py-2 px-4 rounded-lg border border-[#30363d]">
            {proxyReady ? (
              <>
                <div className="w-2.5 h-2.5 bg-green-500 rounded-full animate-pulse"></div>
                <span className="text-sm font-medium text-green-400">底层网关运行中</span>
              </>
            ) : (
              <>
                <Loader2 className="w-4 h-4 text-orange-400 animate-spin" />
                <span className="text-sm font-medium text-orange-400">底层网关初始化...</span>
              </>
            )}
          </div>

          <div className="space-y-2">
            <label className="text-sm font-medium text-gray-300 ml-1">选择模型服务商</label>
            <select 
              value={modelType}
              onChange={(e) => setModelType(e.target.value)}
              className="w-full bg-[#0d1117] border border-[#30363d] rounded-xl px-4 py-3 text-white focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all"
            >
              <option value="deepseek">DeepSeek (深度求索)</option>
              <option value="kimi">Kimi (月之暗面)</option>
              <option value="minimax">MiniMax (稀宇科技)</option>
            </select>
          </div>

          <div className="space-y-2">
            <label className="text-sm font-medium text-gray-300 ml-1">API Key</label>
            <input 
              type="password" 
              value={apiKey}
              onChange={(e) => setApiKey(e.target.value)}
              placeholder="sk-..."
              className="w-full bg-[#0d1117] border border-[#30363d] rounded-xl px-4 py-3 text-white placeholder-gray-600 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all"
            />
          </div>

          <button 
            onClick={handleStart}
            disabled={isStarting || !proxyReady || !apiKey}
            className={`w-full py-3.5 rounded-xl font-bold flex items-center justify-center space-x-2 transition-all shadow-lg
              ${isStarting || !proxyReady || !apiKey 
                ? "bg-[#30363d] text-gray-500 cursor-not-allowed" 
                : "bg-blue-600 hover:bg-blue-500 text-white hover:shadow-blue-500/20"
              }
            `}
          >
            {isStarting ? (
              <>
                <Loader2 className="w-5 h-5 animate-spin" />
                <span>配置写入中...</span>
              </>
            ) : (
              <>
                <Check className="w-5 h-5" />
                <span>一键接管并启动</span>
              </>
            )}
          </button>
        </div>
        
        {/* Footer */}
        <div className="bg-[#0d1117] p-4 text-center text-xs text-[#8b949e]">
          基于 CC Switch Proxy Engine 构建
        </div>
      </div>
    </div>
  );
}
