# Static demo exports

Run python -B .github/test_export.py and python .github/export.py NEW_DIRECTORY from a clean checkout. Review the ZIP, check its checksum and open index.html offline. The example is fictional and disabled. No website deployment settings are involved.

project-mirrors.json maps destination names to explicit committed source paths and SHA256 hashes of Git blobs. Use sanitized replacements for any live dependencies. Review all content and licenses manually before approving hashes. Only regular static text files qualify. No runtime data, history, credentials or production configuration belong here.

After owner approval, add LICENSE, set the project ID to the approved private repository name and enable the entry. Set Actions variables DEMO_TARGET (jasrasr/name) and DEMO_SHA256 (exact reviewed ZIP digest) and a target-only contents-write secret DEMO_RELEASE_TOKEN. Use a dedicated initialized private target. On main pushes or manual publication, only the approved ZIP and checksum go into a draft release. No files on the target branch are modified. Verify draft assets before manual release. A changed package requires a new approval and version. Disable the entry and remove the token to stop delivery.
