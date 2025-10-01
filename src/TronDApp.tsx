import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { useTronWallet } from "./hooks/useTronWallet";
import { ContractSDK } from "@/lib/contractSdk";
import { Wallet, ArrowDownToLine, ArrowUpFromLine, RefreshCw } from "lucide-react";

// Replace these with your actual contract addresses (Shasta testnet)
const CONTRACT_ADDRESS = "TGaGN5u6gt2SxuTAHLYfrAQRQ63h4mH1YW"; // Your vault contract
const TOKEN_ADDRESS = "TWYdQcPVJr4FU5m7e7Fe64AMZEHZ5ivRue"; // Your ERC20 token

// For testing, you can use these Shasta testnet addresses:
// USDT: TXYZopYRdj2D9XRtbG411XZZ3kM5VkAeBf
// Example vault: TYourVaultContractAddress

export function TronDApp() {
  const { address, tronWeb, isConnecting, error, isConnected, connect, disconnect } = useTronWallet();
  const [sdk, setSdk] = useState<ContractSDK | null>(null);
  const [balance, setBalance] = useState<string>("0");
  const [depositAmount, setDepositAmount] = useState("");
  const [withdrawAmount, setWithdrawAmount] = useState("");
  const [loading, setLoading] = useState(false);
  const [txStatus, setTxStatus] = useState<string>("");

  // Initialize SDK when wallet connects
  useEffect(() => {
    if (tronWeb && isConnected) {
      try {
        // Debug TronWeb instance
        console.log("TronWeb instance:", tronWeb);
        console.log("TronWeb ready:", (tronWeb as any).ready);
        console.log("TronWeb defaultAddress:", tronWeb.defaultAddress);
        console.log("TronWeb contract method:", typeof tronWeb.contract);
        
        const contractSdk = new ContractSDK(CONTRACT_ADDRESS, TOKEN_ADDRESS, tronWeb);
        setSdk(contractSdk);
        setTxStatus("SDK initialized successfully");
      } catch (err) {
        console.error("SDK initialization error:", err);
        setTxStatus(`Error initializing SDK: ${err instanceof Error ? err.message : "Unknown error"}`);
      }
    } else {
      setSdk(null);
    }
  }, [tronWeb, isConnected]);

  // Fetch balance when SDK is ready
  useEffect(() => {
    if (sdk && address) {
      fetchBalance();
    }
  }, [sdk, address]);

  const fetchBalance = async () => {
    if (!sdk || !address) return;

    setLoading(true);
    try {
      const bal = await sdk.balance(address);
      setBalance(bal.toString());
      setTxStatus("Balance fetched successfully");
    } catch (err) {
      setTxStatus(`Error fetching balance: ${err instanceof Error ? err.message : "Unknown error"}`);
    } finally {
      setLoading(false);
    }
  };

  const handleDeposit = async () => {
    if (!sdk || !depositAmount) return;

    setLoading(true);
    setTxStatus("Initiating deposit...");

    try {
      const amount = parseInt(depositAmount);
      if (isNaN(amount) || amount <= 0) {
        throw new Error("Invalid amount");
      }

      setTxStatus("Approving token spend...");
      const txHash = await sdk.deposit(amount);
      setTxStatus(`Deposit successful! TX: ${txHash}`);
      setDepositAmount("");
      
      // Refresh balance after deposit
      setTimeout(() => fetchBalance(), 2000);
    } catch (err) {
      setTxStatus(`Deposit failed: ${err instanceof Error ? err.message : "Unknown error"}`);
    } finally {
      setLoading(false);
    }
  };

  const handleWithdraw = async () => {
    if (!sdk || !withdrawAmount) return;

    setLoading(true);
    setTxStatus("Initiating withdrawal...");

    try {
      const amount = parseInt(withdrawAmount);
      if (isNaN(amount) || amount <= 0) {
        throw new Error("Invalid amount");
      }

      const txHash = await sdk.withdraw(amount);
      setTxStatus(`Withdrawal successful! TX: ${txHash}`);
      setWithdrawAmount("");
      
      // Refresh balance after withdrawal
      setTimeout(() => fetchBalance(), 2000);
    } catch (err) {
      setTxStatus(`Withdrawal failed: ${err instanceof Error ? err.message : "Unknown error"}`);
    } finally {
      setLoading(false);
    }
  };

  const formatAddress = (addr: string) => {
    return `${addr.slice(0, 6)}...${addr.slice(-4)}`;
  };

  return (
    <div className="w-full max-w-2xl mx-auto space-y-4">
      {/* Wallet Connection Card */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Wallet className="h-5 w-5" />
            TronLink Wallet
          </CardTitle>
          <CardDescription>
            Connect your TronLink wallet to interact with the smart contract
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {!isConnected ? (
            <div className="space-y-2">
              <Button 
                onClick={connect} 
                disabled={isConnecting}
                className="w-full"
              >
                {isConnecting ? "Connecting..." : "Connect TronLink"}
              </Button>
              {error && (
                <p className="text-sm text-destructive">{error}</p>
              )}
            </div>
          ) : (
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-medium">Connected</p>
                  <p className="text-sm text-muted-foreground font-mono">
                    {address ? formatAddress(address) : ""}
                  </p>
                </div>
                <Button 
                  onClick={disconnect} 
                  variant="outline"
                  size="sm"
                >
                  Disconnect
                </Button>
              </div>
              {sdk && (
                <div className="pt-2 border-t">
                  <p className="text-xs text-muted-foreground">Contract: {sdk.getContractAddress() ? formatAddress(sdk.getContractAddress() as string) : "N/A"}</p>
                  <p className="text-xs text-muted-foreground">Token: {sdk.getTokenAddress() ? formatAddress(sdk.getTokenAddress() as string) : "N/A"}</p>
                </div>
              )}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Balance Card */}
      {isConnected && sdk && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center justify-between">
              <span>Your Balance</span>
              <Button
                onClick={fetchBalance}
                disabled={loading}
                size="sm"
                variant="ghost"
              >
                <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
              </Button>
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-3xl font-bold font-mono">{balance}</p>
            <p className="text-sm text-muted-foreground">tokens in vault</p>
          </CardContent>
        </Card>
      )}

      {/* Deposit Card */}
      {isConnected && sdk && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <ArrowDownToLine className="h-5 w-5" />
              Deposit Tokens
            </CardTitle>
            <CardDescription>
              Deposit tokens into the vault contract
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="deposit-amount">Amount</Label>
              <Input
                id="deposit-amount"
                type="number"
                placeholder="Enter amount"
                value={depositAmount}
                onChange={(e) => setDepositAmount(e.target.value)}
                disabled={loading}
              />
            </div>
            <Button
              onClick={handleDeposit}
              disabled={loading || !depositAmount}
              className="w-full"
            >
              {loading ? "Processing..." : "Deposit"}
            </Button>
          </CardContent>
        </Card>
      )}

      {/* Withdraw Card */}
      {isConnected && sdk && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <ArrowUpFromLine className="h-5 w-5" />
              Withdraw Tokens
            </CardTitle>
            <CardDescription>
              Withdraw tokens from the vault contract
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="withdraw-amount">Amount</Label>
              <Input
                id="withdraw-amount"
                type="number"
                placeholder="Enter amount"
                value={withdrawAmount}
                onChange={(e) => setWithdrawAmount(e.target.value)}
                disabled={loading}
              />
            </div>
            <Button
              onClick={handleWithdraw}
              disabled={loading || !withdrawAmount}
              className="w-full"
              variant="secondary"
            >
              {loading ? "Processing..." : "Withdraw"}
            </Button>
          </CardContent>
        </Card>
      )}

      {/* Debug Card - Remove in production */}
      {isConnected && (
        <Card className="border-yellow-200 bg-yellow-50">
          <CardHeader>
            <CardTitle className="text-sm text-yellow-800">Debug Information</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-xs space-y-1">
              <p><strong>Address:</strong> {address}</p>
              <p><strong>TronWeb Ready:</strong> {(tronWeb as any)?.ready ? "Yes" : "No"}</p>
              <p><strong>Has Contract Method:</strong> {tronWeb?.contract ? "Yes" : "No"}</p>
              <p><strong>Has Default Address:</strong> {tronWeb?.defaultAddress ? "Yes" : "No"}</p>
              <p><strong>Contract Address:</strong> {CONTRACT_ADDRESS}</p>
              <p><strong>Token Address:</strong> {TOKEN_ADDRESS}</p>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Status Card */}
      {txStatus && (
        <Card>
          <CardHeader>
            <CardTitle className="text-sm">Transaction Status</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-sm font-mono break-all">{txStatus}</p>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
