import * as StellarSdk from '@stellar/stellar-sdk';
import bip39 from 'bip39';
import { derivePath } from 'ed25519-hd-key';

const mnemonic1 = "faint horn exchange artefact blind want eternal alley elite bicycle say ostrich want endorse admit unaware expand gloom until warfare oval machine bleak entry";
const mnemonic2 = "abstract blade flag kangaroo april provide rotate upper impact legal auction dumb panel blur tobacco physical scatter job antique swear jungle slush paddle desk";
const targetPubKey = "GBMSHUPA5IDWYDIIHPG4QRNTGBROWFHRJHPWAOX6XQWTOMJMVJIQ3B6R";

function checkMnemonic(mnemonic) {
    try {
        const seed = bip39.mnemonicToSeedSync(mnemonic);
        // Stellar derivation path
        const derived = derivePath("m/44'/148'/0'", seed.toString('hex'));
        const keypair = StellarSdk.Keypair.fromRawEd25519Seed(derived.key);
        
        const pubKey = keypair.publicKey();
        const secKey = keypair.secret();
        
        console.log(`PubKey: ${pubKey}`);
        if (pubKey === targetPubKey) {
            console.log(`MATCH! Secret: ${secKey}`);
            return secKey;
        }
    } catch (e) {
        console.log(`Error: ${e.message}`);
    }
    return null;
}

const s1 = checkMnemonic(mnemonic1);
const s2 = checkMnemonic(mnemonic2);

if (s1) console.log(`DEPLOY_KEY=${s1}`);
if (s2) console.log(`DEPLOY_KEY=${s2}`);
