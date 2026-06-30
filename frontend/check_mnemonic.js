import * as StellarSdk from '@stellar/stellar-sdk';

const mnemonic1 = "faint horn exchange artefact blind want eternal alley elite bicycle say ostrich want endorse admit unaware expand gloom until warfare oval machine bleak entry";
const mnemonic2 = "abstract blade flag kangaroo april provide rotate upper impact legal auction dumb panel blur tobacco physical scatter job antique swear jungle slush paddle desk";

const targetPubKey = "GBMSHUPA5IDWYDIIHPG4QRNTGBROWFHRJHPWAOX6XQWTOMJMVJIQ3B6R";

function checkMnemonic(mnemonic) {
    try {
        const wallet = StellarSdk.Keypair.fromMnemonic(mnemonic);
        const pubKey = wallet.publicKey();
        const secKey = wallet.secret();
        console.log(`Mnemonic: ${mnemonic.substring(0, 15)}... -> PubKey: ${pubKey}`);
        if (pubKey === targetPubKey) {
            console.log(`MATCH FOUND! Secret Key: ${secKey}`);
            return secKey;
        }
    } catch (e) {
        console.log(`Error processing mnemonic: ${e.message}`);
    }
    return null;
}

console.log("Checking mnemonics...");
const sk1 = checkMnemonic(mnemonic1);
const sk2 = checkMnemonic(mnemonic2);

if (sk1) {
    console.log(`SK1_MATCH=${sk1}`);
} else if (sk2) {
    console.log(`SK2_MATCH=${sk2}`);
} else {
    console.log("NO_MATCH");
}
