import { TronWeb, Contract } from "tronweb"

const abi = [
	{
		"inputs": [
			{
				"internalType": "uint256",
				"name": "amount",
				"type": "uint256"
			}
		],
		"name": "deposit",
		"outputs": [],
		"stateMutability": "nonpayable",
		"type": "function"
	},
	{
		"inputs": [
			{
				"internalType": "address",
				"name": "_token",
				"type": "address"
			}
		],
		"stateMutability": "nonpayable",
		"type": "constructor"
	},
	{
		"inputs": [
			{
				"internalType": "address",
				"name": "token",
				"type": "address"
			}
		],
		"name": "SafeERC20FailedOperation",
		"type": "error"
	},
	{
		"inputs": [
			{
				"internalType": "uint256",
				"name": "amount",
				"type": "uint256"
			}
		],
		"name": "withdraw",
		"outputs": [],
		"stateMutability": "nonpayable",
		"type": "function"
	},
	{
		"inputs": [
			{
				"internalType": "address",
				"name": "account",
				"type": "address"
			}
		],
		"name": "balance",
		"outputs": [
			{
				"internalType": "uint256",
				"name": "",
				"type": "uint256"
			}
		],
		"stateMutability": "view",
		"type": "function"
	},
	{
		"inputs": [],
		"name": "token",
		"outputs": [
			{
				"internalType": "contract IERC20",
				"name": "",
				"type": "address"
			}
		],
		"stateMutability": "view",
		"type": "function"
	}
]

const erc20Abi = [
	{
		"inputs": [
			{
				"internalType": "address",
				"name": "spender",
				"type": "address"
			},
			{
				"internalType": "uint256",
				"name": "amount",
				"type": "uint256"
			}
		],
		"name": "approve",
		"outputs": [
			{
				"internalType": "bool",
				"name": "",
				"type": "bool"
			}
		],
		"stateMutability": "nonpayable",
		"type": "function"
	}
]


export class ContractSDK {
    private readonly contract: Contract;
    private readonly erc20: Contract;
    private readonly tronweb: TronWeb;

    constructor(contractAddress: string, tokenAddress: string, tronWeb?: TronWeb) {
        if (tronWeb) {
            // Use injected TronWeb from wallet
            this.tronweb = tronWeb;
        } else {
            // Fallback to default TronWeb instance
            this.tronweb = new TronWeb({
                fullHost: "https://api.shasta.trongrid.io",
            });
        }
        
        // Validate TronWeb instance before creating contracts
        if (!this.tronweb) {
            throw new Error("Invalid TronWeb instance provided");
        }
        
        // Check if TronWeb has required methods for contract interaction
        if (!this.tronweb.contract || !this.tronweb.defaultAddress) {
            console.error("TronWeb validation failed:", {
                hasContract: !!this.tronweb.contract,
                hasDefaultAddress: !!this.tronweb.defaultAddress,
                tronWebKeys: Object.keys(this.tronweb)
            });
            throw new Error("TronWeb instance is not properly initialized");
        }
        
        // For wallet-connected TronWeb, check if it's connected (if method exists)
        if (tronWeb && typeof this.tronweb.isConnected === 'function' && !this.tronweb.isConnected()) {
            throw new Error("TronWeb is not connected");
        }
        
        try {
            console.log("Creating contracts with TronWeb:", {
                contractAddress,
                tokenAddress,
                tronWebType: typeof this.tronweb,
                tronWebConstructor: this.tronweb.constructor?.name
            });
            
            // Use the contract method directly from TronWeb instance
            this.contract = this.tronweb.contract(abi, contractAddress);
            this.erc20 = this.tronweb.contract(erc20Abi, tokenAddress);
            
            console.log("Contracts created successfully using direct method");
        } catch (error) {
            console.error("Direct contract creation failed:", error);
            
            // Fallback to Contract constructor with wrapper
            try {
                console.log("Trying Contract constructor with wrapper...");
                
                // Create a proper TronWeb-like object
                const tronWebWrapper = this.tronweb as any;
                tronWebWrapper.constructor = { name: 'TronWeb' };
                tronWebWrapper.isConnected = () => true;
                
                this.contract = new Contract(tronWebWrapper, abi, contractAddress);
                this.erc20 = new Contract(tronWebWrapper, erc20Abi, tokenAddress);
                
                console.log("Contract constructor with wrapper succeeded");
            } catch (wrapperError) {
                console.error("Wrapper approach failed:", wrapperError);
                
                // Final fallback - create new TronWeb instance
                try {
                    console.log("Trying new TronWeb instance...");
                    const { TronWeb } = require("tronweb");
                    const altTronWeb = new TronWeb({
                        fullHost: this.tronweb.fullNode.host,
                        privateKey: this.tronweb.defaultPrivateKey || undefined,
                        headers: this.tronweb.fullNode.headers
                    });
                    
                    // Set the address from the original instance
                    if (this.tronweb.defaultAddress) {
                        altTronWeb.setAddress(this.tronweb.defaultAddress.base58);
                    }
                    
                    this.contract = new Contract(altTronWeb, abi, contractAddress);
                    this.erc20 = new Contract(altTronWeb, erc20Abi, tokenAddress);
                    
                    console.log("New TronWeb instance contracts created successfully");
                } catch (altError) {
                    console.error("All approaches failed:", altError);
                    throw new Error(`Failed to create contract instances: ${error instanceof Error ? error.message : 'Unknown error'}`);
                }
            }
        }
    }
    
    async deposit(amount: number) {
        await this.erc20.approve(this.contract.address, amount).send();
        console.log("Approved");
        const txHash = await this.contract.deposit(amount).send();
        return txHash;
    }

    async withdraw(amount: number) {
        const txHash = await this.contract.withdraw(amount).send();
        return txHash;
    }

    async balance(address: string) {
        const balance = await this.contract.balance(address).call();
        return balance;
    }

    getContractAddress() {
        return this.contract.address;
    }

    getTokenAddress() {
        return this.erc20.address;
    }
}

// Export ABIs for potential use
export { abi, erc20Abi };