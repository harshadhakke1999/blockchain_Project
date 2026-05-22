import React, { useState, useEffect } from "react";
import Web3 from "web3";


const abi = JSON.parse('[{"inputs":[{"internalType":"string","name":"name_","type":"string"},{"internalType":"string","name":"symbol_","type":"string"},{"internalType":"uint256","name":"initialBalance_","type":"uint256"},{"internalType":"address payable","name":"feeReceiver_","type":"address"}],"stateMutability":"payable","type":"constructor"},{"anonymous":false,"inputs":[{"indexed":true,"internalType":"address","name":"owner","type":"address"},{"indexed":true,"internalType":"address","name":"spender","type":"address"},{"indexed":false,"internalType":"uint256","name":"value","type":"uint256"}],"name":"Approval","type":"event"},{"anonymous":false,"inputs":[{"indexed":true,"internalType":"address","name":"from","type":"address"},{"indexed":true,"internalType":"address","name":"to","type":"address"},{"indexed":false,"internalType":"uint256","name":"value","type":"uint256"}],"name":"Transfer","type":"event"},{"inputs":[{"internalType":"address","name":"owner","type":"address"},{"internalType":"address","name":"spender","type":"address"}],"name":"allowance","outputs":[{"internalType":"uint256","name":"","type":"uint256"}],"stateMutability":"view","type":"function"},{"inputs":[{"internalType":"address","name":"spender","type":"address"},{"internalType":"uint256","name":"amount","type":"uint256"}],"name":"approve","outputs":[{"internalType":"bool","name":"","type":"bool"}],"stateMutability":"nonpayable","type":"function"},{"inputs":[{"internalType":"address","name":"account","type":"address"}],"name":"balanceOf","outputs":[{"internalType":"uint256","name":"","type":"uint256"}],"stateMutability":"view","type":"function"},{"inputs":[],"name":"decimals","outputs":[{"internalType":"uint8","name":"","type":"uint8"}],"stateMutability":"view","type":"function"},{"inputs":[{"internalType":"address","name":"spender","type":"address"},{"internalType":"uint256","name":"subtractedValue","type":"uint256"}],"name":"decreaseAllowance","outputs":[{"internalType":"bool","name":"","type":"bool"}],"stateMutability":"nonpayable","type":"function"},{"inputs":[],"name":"generator","outputs":[{"internalType":"string","name":"","type":"string"}],"stateMutability":"pure","type":"function"},{"inputs":[{"internalType":"address","name":"spender","type":"address"},{"internalType":"uint256","name":"addedValue","type":"uint256"}],"name":"increaseAllowance","outputs":[{"internalType":"bool","name":"","type":"bool"}],"stateMutability":"nonpayable","type":"function"},{"inputs":[],"name":"name","outputs":[{"internalType":"string","name":"","type":"string"}],"stateMutability":"view","type":"function"},{"inputs":[],"name":"symbol","outputs":[{"internalType":"string","name":"","type":"string"}],"stateMutability":"view","type":"function"},{"inputs":[],"name":"totalSupply","outputs":[{"internalType":"uint256","name":"","type":"uint256"}],"stateMutability":"view","type":"function"},{"inputs":[{"internalType":"address","name":"recipient","type":"address"},{"internalType":"uint256","name":"amount","type":"uint256"}],"name":"transfer","outputs":[{"internalType":"bool","name":"","type":"bool"}],"stateMutability":"nonpayable","type":"function"},{"inputs":[{"internalType":"address","name":"sender","type":"address"},{"internalType":"address","name":"recipient","type":"address"},{"internalType":"uint256","name":"amount","type":"uint256"}],"name":"transferFrom","outputs":[{"internalType":"bool","name":"","type":"bool"}],"stateMutability":"nonpayable","type":"function"},{"inputs":[],"name":"version","outputs":[{"internalType":"string","name":"","type":"string"}],"stateMutability":"view","type":"function"}]');

function Main(props){
    // States
    const [receiverAddress, setReceiverAddress] = useState("");
    const [transferAmount, setTransferAmount]   = useState("");
    const [tokenAddress, setTokenAddress]       = useState("");

    const [tokenSymbol, setTokenSymbol]         = useState("tokens");
    const [userBalance, setUserBalance]         = useState("0");
    const [isLoading, setIsLoading]             = useState(false);
    const [txStatus, setTxStatus]               = useState("");
    const [txHistory, setTxHistory]             = useState([]);

    // Web3 / MetaMask States
    const [account, setAccount]                 = useState(null);
    const [web3Instance, setWeb3Instance]       = useState(null);

    // Initialize MetaMask connection on mount
    useEffect(() => {
        // Load Activity History from Local Storage
        const savedHistory = JSON.parse(localStorage.getItem("txHistory") || "[]");
        setTxHistory(savedHistory);

        async function initWeb3() {
            if (window.ethereum) {
                const w3 = new Web3(window.ethereum);
                setWeb3Instance(w3);
                try {
                    // Start authentication explicitly (triggers popup connection request)
                    const accounts = await window.ethereum.request({ method: 'eth_requestAccounts' });
                    setAccount(accounts[0]);
                } catch(e) {
                    console.log("MetaMask connection rejected inside mount.");
                }

                // Auto-refresh when user switches MetaMask accounts
                window.ethereum.on('accountsChanged', function (accounts) {
                    if (accounts.length > 0) {
                        setAccount(accounts[0]);
                    } else {
                        setAccount(null); // disconnected
                    }
                });
            } else {
                setTxStatus("⚠️ Please install MetaMask as a browser extension to continue!");
            }
        }
        initWeb3();
    }, []);

    // Manual connect wallet trigger if they closed it previously
    const connectWallet = async () => {
        if(window.ethereum) {
            try {
                const accounts = await window.ethereum.request({ method: 'eth_requestAccounts' });
                setAccount(accounts[0]);
            } catch(e) {
                setTxStatus("⚠️ You rejected the MetaMask connection prompt.");
            }
        } else {
            window.alert('MetaMask is not installed!');
        }
    }

    // Automatically check for valid token address to fetch LIVE balance & symbol
    useEffect(() => {
        async function fetchTokenInfo() {
            if(web3Instance && web3Instance.utils.isAddress(tokenAddress) && account) {
                try {
                    const contract = new web3Instance.eth.Contract(abi, tokenAddress);
                    const sym = await contract.methods.symbol().call();
                    const rawBal = await contract.methods.balanceOf(account).call();
                    
                    let dec = 18;
                    try { dec = await contract.methods.decimals().call(); }catch(e){}
                    
                    const formattedBal = rawBal / (10 ** dec);
                    
                    setTokenSymbol(sym);
                    setUserBalance(formattedBal.toString());
                } catch(e) {
                    setTokenSymbol("tokens");
                    setUserBalance("0");
                }
            } else {
                setTokenSymbol("tokens");
                setUserBalance("0");
            }
        }
        fetchTokenInfo();
    }, [tokenAddress, web3Instance, account]);

    // Main Transfer Execution Method
    async function transfer(){
        if(!web3Instance) return setTxStatus("❌ Web3 provider not found. Please install MetaMask!");
        if(!account) return setTxStatus("❌ Please connect your wallet first.");
        if(!web3Instance.utils.isAddress(receiverAddress)) return setTxStatus("❌ Invalid Receiver Address!");
        
        setIsLoading(true);
        setTxStatus("");

        try {
            const tokenContract = new web3Instance.eth.Contract(abi, tokenAddress);
            let dec = 18;
            try { dec = await tokenContract.methods.decimals().call(); } catch(e){}
            
            let value;
            if (Number(dec) === 18) {
                value = web3Instance.utils.toWei(transferAmount.toString(), 'ether');
            } else if (Number(dec) === 6) {
                value = web3Instance.utils.toWei(transferAmount.toString(), 'mwei');
            } else {
                value = web3Instance.utils.toBN(Math.floor(transferAmount * (10 ** dec))).toString(); 
            }

            // Triggers MetaMask window for user signature & gas payment approval
            await tokenContract.methods.transfer(receiverAddress, value).send({
                from: account
            })
            .on('transactionHash', async function(hash){
                setTxStatus(`⏳ Requesting Blockchain... Tx: ${hash.substring(0,18)}...`);
                
                // Automatically redirect to Etherscan
                try {
                    const chainId = await web3Instance.eth.getChainId();
                    let prefix = "https://etherscan.io";
                    if (Number(chainId) === 11155111) prefix = "https://sepolia.etherscan.io";
                    else if (Number(chainId) === 5) prefix = "https://goerli.etherscan.io";
                    else if (Number(chainId) === 17000) prefix = "https://holesky.etherscan.io";
                    
                    // Don't pop open if they are testing on Local Ganache/Hardhat networks
                    if (Number(chainId) !== 1337 && Number(chainId) !== 31337 && Number(chainId) !== 5777) {
                        window.open(`${prefix}/tx/${hash}`, "_blank");
                    }
                } catch(e) {
                    console.error("Could not fetch chain ID for Etherscan routing");
                }
            })
            .on('receipt', async function(receipt){
                setIsLoading(false);
                setTxStatus(`✅ Transfer Complete! (Block: ${receipt.blockNumber})`);
                
                // Determine correct block explorer link
                let explorerLink = `https://sepolia.etherscan.io/tx/${receipt.transactionHash}`;
                try {
                    const chainId = await web3Instance.eth.getChainId();
                    if (Number(chainId) === 1) explorerLink = `https://etherscan.io/tx/${receipt.transactionHash}`;
                    else if (Number(chainId) === 5) explorerLink = `https://goerli.etherscan.io/tx/${receipt.transactionHash}`;
                    else if (Number(chainId) === 17000) explorerLink = `https://holesky.etherscan.io/tx/${receipt.transactionHash}`;
                } catch(e) {}
                
                // Save Transaction to local History Feed
                const newTx = {
                    date: new Date().toLocaleString(),
                    hash: receipt.transactionHash,
                    to: receiverAddress,
                    amount: transferAmount,
                    symbol: tokenSymbol,
                    link: explorerLink
                };
                setTxHistory(prev => {
                    const updated = [newTx, ...prev];
                    localStorage.setItem("txHistory", JSON.stringify(updated));
                    return updated;
                });

                // Immediately refresh updated token balance after block confirmed
                tokenContract.methods.balanceOf(account).call().then(rawBal => setUserBalance((rawBal / (10 ** dec)).toString()));
            })
            .on('error', function(error){
                setIsLoading(false);
                setTxStatus(`❌ Transfer failed or rejected: ${error.message}`);
            });
            
        } catch(error) {
            setIsLoading(false);
            setTxStatus(`❌ Error processing transaction: ${error.message}`);
            console.log(error);
        }
    }

    return(
        <div className="glass-card">
            <div className="card-content">
                <div className="card-title">
                    DappBlocks
                </div>
                
                {/* Advanced MetaMask Connect/Info Display */}
                <div className="user-info">
                    {account ? (
                        <div className="info-badge" style={{background: 'rgba(97, 218, 251, 0.15)', border: '1px solid #61dafb', cursor: 'default'}}>
                            💳 Connected: <span>{account.substring(0,6)}...{account.substring(account.length-4)}</span>
                        </div>
                    ) : (
                        <button className="btn-primary" style={{padding: '8px 20px', width: 'auto', marginTop: 0, fontSize: '0.9rem'}} onClick={connectWallet}>
                            Connect MetaMask
                        </button>
                    )}
                </div>

                <div className="form-group">
                    <label className="form-label flex-between">
                        <span>Token Address</span>
                        <span className="balance-badge">Balance: {userBalance} {tokenSymbol}</span>
                    </label>
                    <input
                        type="text"
                        className="form-input"
                        onChange={(event) => setTokenAddress(event.target.value)}
                        placeholder="0x...0000"
                    />
                </div>

                <div className="form-group">
                    <label className="form-label">Send to</label>
                    <input
                        type="text"
                        className="form-input"
                        onChange={(event) => setReceiverAddress(event.target.value)}
                        placeholder="0x...0000"
                    />
                </div>

                <div className="form-group">
                    <label className="form-label">Amount</label>
                    <div className="input-row" style={{position: 'relative'}}>
                        <input
                            type="text"
                            value={transferAmount}
                            className="form-input"
                            style={{ flex: 1, paddingRight: '60px' }}
                            onChange={(event) => setTransferAmount(event.target.value)}
                            placeholder="0.0" 
                        />
                        <button 
                            className="max-btn" 
                            onClick={(e) => { e.preventDefault(); setTransferAmount(userBalance); }}
                        >MAX</button>
                        <span className="token-label" style={{minWidth: '50px'}}>{tokenSymbol}</span>
                    </div>
                </div>

                <button
                    className="btn-primary"
                    onClick={() => transfer()}
                    disabled={isLoading || !account}
                    style={{opacity: (isLoading || !account) ? 0.5 : 1, cursor: (isLoading || !account) ? 'not-allowed' : 'pointer'}}
                >
                    {isLoading ? "Awaiting MetaMask..." : "Send Transfer"}
                </button>

                {txStatus && (
                    <div className="tx-status">
                        {txStatus}
                    </div>
                )}

                {txHistory.length > 0 && (
                    <div className="history-section">
                        <h4 className="history-title">Recent Activity</h4>
                        <div className="history-list">
                            {txHistory.map((tx, idx) => (
                                <div key={idx} className="history-item">
                                    <div className="history-info">
                                        <span className="history-amount">-{tx.amount} {tx.symbol}</span>
                                        <span className="history-to">To: {tx.to.substring(0,6)}...{tx.to.substring(tx.to.length-4)}</span>
                                    </div>
                                    <div className="history-meta">
                                        <span className="history-date">{tx.date}</span>
                                        <a href={tx.link || `https://sepolia.etherscan.io/tx/${tx.hash}`} target="_blank" rel="noreferrer" className="history-hash">{tx.hash.substring(0,8)}...</a>
                                    </div>
                                </div>
                            ))}
                        </div>
                    </div>
                )}
            </div>
        </div>
    );
}

export default Main;