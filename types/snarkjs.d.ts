declare module "snarkjs" {
    export namespace groth16 {
        function fullProve(
            input: Record<string, string | string[]>,
            wasmFile: string,
            zkeyFile: string
        ): Promise<{ proof: any; publicSignals: string[] }>;

        function verify(
            vkey: any,
            publicSignals: string[],
            proof: any
        ): Promise<boolean>;

        function exportSolidityCallData(
            proof: any,
            publicSignals: string[]
        ): Promise<string>;
    }

    export namespace zKey {
        function newZKey(
            r1csFile: string,
            ptauFile: string,
            zkeyFile: string
        ): Promise<void>;

        function contribute(
            oldZkeyFile: string,
            newZkeyFile: string,
            name: string,
            entropy: string
        ): Promise<void>;

        function exportVerificationKey(zkeyFile: string): Promise<any>;

        function exportSolidityVerifier(
            zkeyFile: string,
            templates: Record<string, string>
        ): Promise<string>;
    }
}
