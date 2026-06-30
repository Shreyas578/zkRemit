export interface RemittanceMetadata {
  amount: string;
  recipient: string;
  corridorId: number;
  timestamp: string;
  proofHex: string;
  publicInputsHex: string;
}

export async function uploadToPinata(metadata: RemittanceMetadata): Promise<string> {
  const pinataJWT = import.meta.env.VITE_PINATA_JWT;
  
  if (!pinataJWT) {
    console.warn("No Pinata JWT provided in .env. Skipping IPFS upload.");
    return "";
  }

  try {
    const data = JSON.stringify({
      pinataOptions: {
        cidVersion: 1
      },
      pinataMetadata: {
        name: `zkRemit_Tx_${Date.now()}.json`,
      },
      pinataContent: metadata
    });

    const res = await fetch("https://api.pinata.cloud/pinning/pinJSONToIPFS", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Authorization": `Bearer ${pinataJWT}`
      },
      body: data
    });

    if (!res.ok) {
      const errorData = await res.json();
      throw new Error(`Pinata upload failed: ${errorData.error?.details || res.statusText}`);
    }

    const result = await res.json();
    return result.IpfsHash; // Returns the CID
  } catch (error) {
    console.error("Error uploading to Pinata:", error);
    throw error;
  }
}
