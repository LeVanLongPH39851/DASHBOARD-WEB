// =============================================================================
// JENKINSFILE — DASHBOARD-WEB (Kubernetes Jenkins + Gitea + Harbor + GitOps)
// -----------------------------------------------------------------------------
// Tự động phân luồng theo đúng 3 sự kiện từ Gitea bắn sang:
//   1. BƯỚC 4 (PR vào main)      : Chỉ chạy CI (Lint, Unit Test, Security Scan).
//                                  [KHÔNG build image | KHÔNG chạm GitOps]
//   2. BƯỚC 5 (Tag vX.Y.Z-rc.N)  : Build Docker image -> Push lên Harbor ->
//                                  COMMIT THẲNG vào kho GitOps: envs/staging/web/
//   3. BƯỚC 6 (Tag vX.Y.Z)       : Kiểm tra đúng commit bản RC -> KHÔNG build lại ->
//                                  Đổi nhãn image RC trên Harbor thành vX.Y.Z ->
//                                  CHỈ MỞ PR vào kho GitOps: envs/<khách>/prod/
// =============================================================================

pipeline {
    agent {
        kubernetes {
            yaml '''
apiVersion: v1
kind: Pod
spec:
  containers:
    - name: node
      image: node:20-alpine
      command:
        - cat
      tty: true
      resources:
        requests:
          cpu: 200m
          memory: 512Mi
        limits:
          cpu: "1"
          memory: 2Gi
    - name: kaniko-frontend
      image: gcr.io/kaniko-project/executor:debug
      command:
        - /busybox/cat
      tty: true
      resources:
        requests:
          cpu: 50m
          memory: 64Mi
        limits:
          cpu: "1"
          memory: 2Gi
    - name: kaniko-backend
      image: gcr.io/kaniko-project/executor:debug
      command:
        - /busybox/cat
      tty: true
      resources:
        requests:
          cpu: 50m
          memory: 64Mi
        limits:
          cpu: "1"
          memory: 1Gi
    - name: kaniko-gateway
      image: gcr.io/kaniko-project/executor:debug
      command:
        - /busybox/cat
      tty: true
      resources:
        requests:
          cpu: 50m
          memory: 64Mi
        limits:
          cpu: "1"
          memory: 1Gi
'''
        }
    }

    options {
        timestamps()
        disableConcurrentBuilds(abortPrevious: true)
        timeout(time: 30, unit: 'MINUTES')
    }

    environment {
        // --- Cấu hình Gitea & Kho GitOps (Khớp với cụm Jenkins/Gitea thực tế) ---
        GITEA_BASE_URL     = 'http://100.100.11.22:30300'
        APP_REPO_OWNER     = 'lvlong'
        APP_REPO_NAME      = 'DASHBOARD-WEB'
        GITOPS_OWNER       = 'lvlong'
        GITOPS_REPO        = 'DASHBOARD-GITOPS'
        GITOPS_BASE_BRANCH = 'main'
        CUSTOMER_CODE      = 'default-customer'   // Tương ứng thư mục envs/<khách>/prod/

        // --- Cấu hình Harbor Registry ---
        HARBOR_SCHEME      = 'http'
        HARBOR_REGISTRY    = '100.100.11.2:30002'
        HARBOR_PROJECT     = 'web'

        // --- Jenkins Credentials IDs ---
        // 'gitea-admin' đã có sẵn từ OpenBao hub/jenkins trên hệ thống của bạn
        GITEA_CRED_ID      = 'gitea-admin'
        HARBOR_CRED_ID     = 'harbor-robot-creds'

        // Danh sách 3 service trong monorepo DASHBOARD-WEB
        SERVICES           = 'frontend backend api_gateway'
    }

    stages {
        stage('Initialize & Detect Event') {
            steps {
                script {
                    def eventType = 'BRANCH_PUSH'
                    if (env.CHANGE_ID) {
                        eventType = "PULL_REQUEST (#${env.CHANGE_ID}: ${env.CHANGE_BRANCH} -> ${env.CHANGE_TARGET})"
                    } else if (env.TAG_NAME ==~ /^v[0-9]+\.[0-9]+\.[0-9]+-rc\.[0-9]+$/) {
                        eventType = "STAGING_RC_TAG (${env.TAG_NAME})"
                    } else if (env.TAG_NAME ==~ /^v[0-9]+\.[0-9]+\.[0-9]+$/) {
                        eventType = "PRODUCTION_RELEASE_TAG (${env.TAG_NAME})"
                    }
                    echo "============================================================"
                    echo " Sự kiện Gitea : ${eventType}"
                    echo " Commit SHA    : ${env.GIT_COMMIT ?: 'N/A'}"
                    echo "============================================================"
                }
                container('node') {
                    sh 'node -v && npm -v'
                }
            }
        }

        // =====================================================================
        // LUỒNG 1 — BƯỚC 4: IN REVIEW -> GATE 3 (CHỈ CHẠY KHI MỞ / CẬP NHẬT PR)
        // [KHÔNG build image | KHÔNG chạm GitOps]
        // =====================================================================
        stage('Bước 4 [CI] — Pull Request Gate 3') {
            when {
                changeRequest()
            }
            stages {
                stage('CI: Install Dependencies') {
                    steps {
                        echo '[BƯỚC 4 - CI] Cài đặt dependencies cho frontend, backend, api_gateway...'
                        container('node') {
                            sh '''
                                set -e
                                for svc in $SERVICES; do
                                    echo "---> [$svc] npm ci"
                                    (cd "$svc" && npm ci --no-audit --no-fund)
                                done
                            '''
                        }
                    }
                }

                stage('CI: Lint') {
                    steps {
                        echo '[BƯỚC 4 - CI] Chạy kiểm tra Lint cho 3 service...'
                        container('node') {
                            sh '''
                                set -e
                                for svc in $SERVICES; do
                                    echo "---> [$svc] npm run lint"
                                    (cd "$svc" && npm run lint)
                                done
                            '''
                        }
                    }
                }

                stage('CI: Unit Test') {
                    steps {
                        echo '[BƯỚC 4 - CI] Chạy Unit Test cho 3 service...'
                        container('node') {
                            sh '''
                                set -e
                                for svc in $SERVICES; do
                                    echo "---> [$svc] npm test"
                                    (cd "$svc" && npm test)
                                done
                            '''
                        }
                    }
                }

                stage('CI: Security Scan') {
                    steps {
                        echo '[BƯỚC 4 - CI] Quét bảo mật (Secret Leak & Dependency Vulnerability)...'
                        sh '''
                            set -e
                            echo "1) Kiểm tra file nhạy cảm (.env / private key) bị commit nhầm vào Git..."
                            TRACKED_ENV=$(git ls-files "*.env" "*.env.*" ".env*" | grep -vE "\\.example$|\\.sample$|\\.template$" || true)
                            if [ -n "$TRACKED_ENV" ]; then
                                echo "[SECURITY FAIL] Phát hiện file môi trường (.env) bị đưa vào Git:"
                                echo "$TRACKED_ENV"
                                exit 1
                            fi

                            echo "2) Quét lộ Secret / Private Key trong mã nguồn..."
                            if command -v gitleaks >/dev/null 2>&1; then
                                gitleaks detect --source . --no-banner --redact
                            else
                                SECRET_HITS=$(git grep -nEI "(-----BEGIN (RSA|EC|OPENSSH|PRIVATE) KEY-----|ghp_[A-Za-z0-9]{36}|AKIA[0-9A-Z]{16})" -- . ":(exclude)Jenkinsfile" || true)
                                if [ -n "$SECRET_HITS" ]; then
                                    echo "[SECURITY FAIL] Phát hiện dấu hiệu khóa bí mật cứng trong code:"
                                    echo "$SECRET_HITS"
                                    exit 1
                                fi
                                echo "[SECURITY OK] Không phát hiện khóa bí mật cứng."
                            fi
                        '''
                        container('node') {
                            sh '''
                                set -e
                                echo "3) Kiểm tra lỗ hổng thư viện (production dependencies)..."
                                for svc in $SERVICES; do
                                    echo "---> [$svc] npm audit (production deps)"
                                    (cd "$svc" && npm audit --omit=dev --audit-level=critical || echo "[SECURITY WARN] [$svc] Có thư viện cũ chứa cảnh báo bảo mật cần lên kế hoạch nâng cấp.")
                                done
                            '''
                        }
                        echo '[BƯỚC 4 - CI HOÀN TẤT] XANH — KHÔNG build Docker image | KHÔNG chạm kho GitOps.'
                    }
                }
            }
        }

        // =====================================================================
        // LUỒNG 2 — BƯỚC 5: STAGING / UAT (CHỈ CHẠY KHI GẮN TAG vX.Y.Z-rc.N)
        // Build Docker image -> Push Harbor -> COMMIT THẲNG vào envs/staging/web/
        // =====================================================================
        stage('Bước 5 [CD Staging] — Build RC & Commit GitOps') {
            when {
                buildingTag()
                tag pattern: '^v[0-9]+\\.[0-9]+\\.[0-9]+-rc\\.[0-9]+$', comparator: 'REGEXP'
            }
            stages {
                stage('Staging: Kiểm tra Tag RC trên main') {
                    steps {
                        withCredentials([usernamePassword(
                            credentialsId: env.GITEA_CRED_ID,
                            usernameVariable: 'GITEA_USER',
                            passwordVariable: 'GITEA_TOKEN'
                        )]) {
                            sh '''
                                set -e
                                BASIC_AUTH=$(printf '%s:%s' "$GITEA_USER" "$GITEA_TOKEN" | base64 | tr -d '\\n')
                                git -c http.extraHeader="Authorization: Basic ${BASIC_AUTH}" fetch origin main:refs/remotes/origin/main
                                if ! git merge-base --is-ancestor HEAD refs/remotes/origin/main; then
                                    echo "[LỖI QUY TRÌNH BƯỚC 5] Tag ${TAG_NAME} KHÔNG nằm trên nhánh main!"
                                    exit 1
                                fi
                                echo "[OK] Tag ${TAG_NAME} hợp lệ trên nhánh main."
                            '''
                        }
                    }
                }

                stage('Staging: Build & Push Docker Images lên Harbor') {
                    steps {
                        withCredentials([usernamePassword(
                            credentialsId: env.HARBOR_CRED_ID,
                            usernameVariable: 'HARBOR_USER',
                            passwordVariable: 'HARBOR_PASS'
                        )]) {
                            sh '''
                                set -e
                                HARBOR_AUTH=$(printf '%s:%s' "$HARBOR_USER" "$HARBOR_PASS" | base64 | tr -d '\\n')
                                printf '{"auths":{"%s":{"auth":"%s"}}}' "$HARBOR_REGISTRY" "$HARBOR_AUTH" > "${WORKSPACE}/_kaniko_config.json"
                            '''
                        }
                        script {
                            try {
                                def buildTargets = [
                                    ['frontend', 'kaniko-frontend'],
                                    ['backend', 'kaniko-backend'],
                                    ['api_gateway', 'kaniko-gateway']
                                ]
                                for (int i = 0; i < buildTargets.size(); i++) {
                                    def svc = buildTargets[i][0]
                                    def containerName = buildTargets[i][1]
                                    container(containerName) {
                                        withEnv(["TARGET_SVC=${svc}"]) {
                                            sh '''
                                                export PATH="/busybox:$PATH"
                                                set -e
                                                mkdir -p /kaniko/.docker
                                                cp "${WORKSPACE}/_kaniko_config.json" /kaniko/.docker/config.json
                                                EXTRA_FLAGS="--skip-tls-verify"
                                                if [ "$HARBOR_SCHEME" = "http" ]; then
                                                    EXTRA_FLAGS="--insecure --skip-tls-verify"
                                                fi
                                                IMAGE_URI="${HARBOR_REGISTRY}/${HARBOR_PROJECT}/${TARGET_SVC}:${TAG_NAME}"
                                                echo "---> [Kaniko] Building & Pushing ${IMAGE_URI}"
                                                /kaniko/executor --context="${WORKSPACE}/${TARGET_SVC}" --dockerfile="${WORKSPACE}/${TARGET_SVC}/Dockerfile" --destination="${IMAGE_URI}" ${EXTRA_FLAGS}
                                            '''
                                        }
                                    }
                                }
                            } finally {
                                sh 'rm -f "${WORKSPACE}/_kaniko_config.json" || true'
                            }
                        }
                    }
                }

                // stage('Staging: COMMIT THẲNG vào Kho GitOps (envs/staging/web/)') {
                //     steps {
                //         withCredentials([usernamePassword(
                //             credentialsId: env.GITEA_CRED_ID,
                //             usernameVariable: 'GITEA_USER',
                //             passwordVariable: 'GITEA_TOKEN'
                //         )]) {
                //             sh '''
                //                 set -e
                //                 GITOPS_DIR="${WORKSPACE}/_gitops_staging"
                //                 rm -rf "$GITOPS_DIR"

                //                 BASIC_AUTH=$(printf '%s:%s' "$GITEA_USER" "$GITEA_TOKEN" | base64 | tr -d '\\n')
                //                 GITOPS_URL="${GITEA_BASE_URL}/${GITOPS_OWNER}/${GITOPS_REPO}.git"

                //                 git -c http.extraHeader="Authorization: Basic ${BASIC_AUTH}" clone --branch "${GITOPS_BASE_BRANCH}" --single-branch "$GITOPS_URL" "$GITOPS_DIR"
                //                 cd "$GITOPS_DIR"

                //                 TARGET_DIR="envs/staging/web"
                //                 if [ ! -d "$TARGET_DIR" ]; then
                //                     echo "[LỖI] Không tìm thấy thư mục ${TARGET_DIR} trong kho GitOps ${GITOPS_REPO}!"
                //                     exit 1
                //                 fi

                //                 for svc in $SERVICES; do
                //                     find "$TARGET_DIR" -type f \\( -name "*.yaml" -o -name "*.yml" \\) -exec sed -i -E "s#(${HARBOR_REGISTRY}/${HARBOR_PROJECT}/${svc}:)[^[:space:]'\\\"]+#\\1${TAG_NAME}#g" {} +
                //                     find "$TARGET_DIR" -type f -name "kustomization.y*ml" -exec sed -i -E "/${svc}/,/newTag:/ s#(newTag:[[:space:]]*)[^[:space:]'\\\"]+#\\1\\\"${TAG_NAME}\\\"#" {} +
                //                 done

                //                 git config user.name "Jenkins CI/CD Bot"
                //                 git config user.email "jenkins-bot@datahub.net.vn"

                //                 if git diff --quiet; then
                //                     echo "[THÔNG BÁO] envs/staging/web/ đã ở sẵn phiên bản ${TAG_NAME}, không cần commit mới."
                //                 else
                //                     git add "$TARGET_DIR"
                //                     git commit -m "[CD][Staging] Deploy DASHBOARD-WEB ${TAG_NAME} vào ${TARGET_DIR}"
                //                     git -c http.extraHeader="Authorization: Basic ${BASIC_AUTH}" push origin "${GITOPS_BASE_BRANCH}"
                //                     echo "[BƯỚC 5 HOÀN TẤT] Đã COMMIT THẲNG ${TAG_NAME} vào ${TARGET_DIR}. Argo CD sẽ tự đồng bộ lên Staging."
                //                 fi
                //             '''
                //         }
                //     }
                // }
            }
        }

        // =====================================================================
        // LUỒNG 3 — BƯỚC 6: PRODUCTION -> GATE 4 (CHỈ CHẠY KHI GẮN TAG vX.Y.Z)
        // Kiểm tra đúng commit bản RC -> Đổi nhãn Harbor (KHÔNG build lại) ->
        // CHỈ MỞ PR vào kho GitOps: envs/<khách>/prod/
        // =====================================================================
        stage('Bước 6 [CD Production] — Retag Harbor & Mở PR GitOps') {
            when {
                buildingTag()
                tag pattern: '^v[0-9]+\\.[0-9]+\\.[0-9]+$', comparator: 'REGEXP'
            }
            stages {
                stage('Prod: Xác minh Tag Prod gắn đúng Commit bản RC') {
                    steps {
                        script {
                            def rcTag = sh(
                                script: '''
                                    git fetch --tags --force >/dev/null 2>&1 || true
                                    git tag --points-at HEAD | grep -E "^${TAG_NAME}-rc\\.[0-9]+$" | sort -V | tail -n 1 || true
                                ''',
                                returnStdout: true
                            ).trim()

                            if (!rcTag) {
                                error "[CHẶN GATE 4 - BƯỚC 6] Commit hiện tại KHÔNG có tag RC (${env.TAG_NAME}-rc.x)! Theo quy trình, DE Leader/Senior/DevOps bắt buộc gắn tag ${env.TAG_NAME} đúng vào commit của bản RC đã vượt qua UAT Staging."
                            }
                            env.SOURCE_RC_TAG = rcTag
                            echo "[OK] Xác nhận tag Production ${env.TAG_NAME} trỏ đúng vào commit của bản RC: ${env.SOURCE_RC_TAG}"
                        }
                    }
                }

                stage('Prod: Đổi nhãn Image trên Harbor (KHÔNG Build Lại)') {
                    steps {
                        withCredentials([usernamePassword(
                            credentialsId: env.HARBOR_CRED_ID,
                            usernameVariable: 'HARBOR_USER',
                            passwordVariable: 'HARBOR_PASS'
                        )]) {
                            sh '''
                                set -e
                                echo "[BƯỚC 6] KHÔNG build lại image — Gắn nhãn ${TAG_NAME} cho image ${SOURCE_RC_TAG} trên Harbor..."
                                for svc in $SERVICES; do
                                    API_URL="${HARBOR_SCHEME}://${HARBOR_REGISTRY}/api/v2.0/projects/${HARBOR_PROJECT}/repositories/${svc}/artifacts/${SOURCE_RC_TAG}/tags"
                                    HTTP_CODE=$(curl -sS -o "${WORKSPACE}/_harbor_retag_${svc}.json" -w "%{http_code}" -u "${HARBOR_USER}:${HARBOR_PASS}" -X POST "${API_URL}" -H "Content-Type: application/json" -d "{\\\"name\\\":\\\"${TAG_NAME}\\\"}")

                                    if [ "$HTTP_CODE" = "201" ] || [ "$HTTP_CODE" = "409" ]; then
                                        echo "---> [${svc}] Đã gắn nhãn ${SOURCE_RC_TAG} -> ${TAG_NAME} trên Harbor (HTTP ${HTTP_CODE})."
                                    else
                                        echo "[LỖI HARBOR API] Không thể gắn nhãn cho ${svc} (HTTP ${HTTP_CODE}):"
                                        cat "${WORKSPACE}/_harbor_retag_${svc}.json" || true
                                        exit 1
                                    fi
                                done
                            '''
                        }
                    }
                }

                stage('Prod: CHỈ MỞ PR vào Kho GitOps (envs/<khách>/prod/)') {
                    steps {
                        container('node') {
                            sh '''
                                node -e '
                                    const fs = require("fs");
                                    const customer = process.env.CUSTOMER_CODE;
                                    const tag = process.env.TAG_NAME;
                                    const rcTag = process.env.SOURCE_RC_TAG;
                                    const payload = {
                                        title: "[Gate 4][Prod][" + customer + "] Release DASHBOARD-WEB " + tag,
                                        head: "release/" + customer + "-prod-" + tag,
                                        base: process.env.GITOPS_BASE_BRANCH,
                                        body: [
                                            "## Yêu cầu phát hành Production (Gate 4)",
                                            "- **Phiên bản Production:** `" + tag + "`",
                                            "- **Promote từ bản RC đã UAT:** `" + rcTag + "` *(Không build lại image)*",
                                            "- **Môi trường đích:** `envs/" + customer + "/prod/`",
                                            "",
                                            "### Checklist dành cho DE Leader trước khi Merge:",
                                            "- [ ] Nếu release phụ thuộc bảng/cột mới của DE: xác nhận DE đã lên Prod xong trước.",
                                            "- [ ] Xác nhận bằng chứng UAT trên Jira đã đầy đủ.",
                                            "- [ ] Duyệt & Merge PR này để Argo CD đồng bộ lên cụm Production khách hàng."
                                        ].join("\\n")
                                    };
                                    fs.writeFileSync(process.env.WORKSPACE + "/_gitea_pr_payload.json", JSON.stringify(payload));
                                '
                            '''
                        }
                        withCredentials([usernamePassword(
                            credentialsId: env.GITEA_CRED_ID,
                            usernameVariable: 'GITEA_USER',
                            passwordVariable: 'GITEA_TOKEN'
                        )]) {
                            sh '''
                                set -e
                                GITOPS_DIR="${WORKSPACE}/_gitops_prod"
                                rm -rf "$GITOPS_DIR"

                                BASIC_AUTH=$(printf '%s:%s' "$GITEA_USER" "$GITEA_TOKEN" | base64 | tr -d '\\n')
                                GITOPS_URL="${GITEA_BASE_URL}/${GITOPS_OWNER}/${GITOPS_REPO}.git"

                                git -c http.extraHeader="Authorization: Basic ${BASIC_AUTH}" clone --branch "${GITOPS_BASE_BRANCH}" --single-branch "$GITOPS_URL" "$GITOPS_DIR"
                                cd "$GITOPS_DIR"

                                TARGET_DIR="envs/${CUSTOMER_CODE}/prod"
                                if [ ! -d "$TARGET_DIR" ]; then
                                    echo "[LỖI] Không tìm thấy thư mục ${TARGET_DIR} trong kho GitOps ${GITOPS_REPO}!"
                                    exit 1
                                fi

                                PR_BRANCH="release/${CUSTOMER_CODE}-prod-${TAG_NAME}"
                                git checkout -B "$PR_BRANCH"

                                for svc in $SERVICES; do
                                    find "$TARGET_DIR" -type f \\( -name "*.yaml" -o -name "*.yml" \\) -exec sed -i -E "s#(${HARBOR_REGISTRY}/${HARBOR_PROJECT}/${svc}:)[^[:space:]'\\\"]+#\\1${TAG_NAME}#g" {} +
                                    find "$TARGET_DIR" -type f -name "kustomization.y*ml" -exec sed -i -E "/${svc}/,/newTag:/ s#(newTag:[[:space:]]*)[^[:space:]'\\\"]+#\\1\\\"${TAG_NAME}\\\"#" {} +
                                done

                                if git diff --quiet; then
                                    echo "[THÔNG BÁO] ${TARGET_DIR} đã ở phiên bản ${TAG_NAME}, không có thay đổi để mở PR."
                                    exit 0
                                fi

                                git config user.name "Jenkins CI/CD Bot"
                                git config user.email "jenkins-bot@datahub.net.vn"
                                git add "$TARGET_DIR"
                                git commit -m "[Gate 4][Prod] Promote DASHBOARD-WEB ${TAG_NAME} (từ ${SOURCE_RC_TAG}) lên ${TARGET_DIR}"
                                git -c http.extraHeader="Authorization: Basic ${BASIC_AUTH}" push -f origin "$PR_BRANCH"

                                HTTP_CODE=$(curl -sS -o "${WORKSPACE}/_gitea_gitops_pr.json" -w "%{http_code}" -u "${GITEA_USER}:${GITEA_TOKEN}" -X POST "${GITEA_BASE_URL}/api/v1/repos/${GITOPS_OWNER}/${GITOPS_REPO}/pulls" -H "Content-Type: application/json" -d @"${WORKSPACE}/_gitea_pr_payload.json")

                                if [ "$HTTP_CODE" = "201" ] || [ "$HTTP_CODE" = "409" ]; then
                                    echo "[BƯỚC 6 HOÀN TẤT] Đã mở PR GitOps cho ${TARGET_DIR} (HTTP ${HTTP_CODE}). Chờ DE Leader duyệt & merge."
                                else
                                    echo "[LỖI GITEA API] Không mở được PR trên kho GitOps (HTTP ${HTTP_CODE}):"
                                    cat "${WORKSPACE}/_gitea_gitops_pr.json" || true
                                    exit 1
                                fi
                            '''
                        }
                    }
                }
            }
        }
    }

    post {
        success {
            echo "[PIPELINE XANH] Hoàn thành xử lý cho nhánh/PR/tag: ${env.CHANGE_ID ? 'PR #' + env.CHANGE_ID : (env.TAG_NAME ?: env.BRANCH_NAME)}"
            script {
                if (env.CHANGE_ID) {
                    withCredentials([usernamePassword(
                        credentialsId: env.GITEA_CRED_ID,
                        usernameVariable: 'GITEA_USER',
                        passwordVariable: 'GITEA_TOKEN'
                    )]) {
                        sh '''
                            PR_HEAD_SHA=$(git rev-parse "refs/remotes/origin/PR-${CHANGE_ID}" 2>/dev/null || git rev-parse HEAD)
                            curl -sS -u "${GITEA_USER}:${GITEA_TOKEN}" -X POST "${GITEA_BASE_URL}/api/v1/repos/${APP_REPO_OWNER}/${APP_REPO_NAME}/statuses/${PR_HEAD_SHA}" -H "Content-Type: application/json" -d "{\\"context\\":\\"jenkins/ci-gate-3\\",\\"description\\":\\"Gate 3 CI PASS (Lint + Unit Test + Security)\\",\\"state\\":\\"success\\",\\"target_url\\":\\"${BUILD_URL}\\"}" >/dev/null 2>&1 || true
                        '''
                    }
                }
            }
        }
        failure {
            echo "[PIPELINE ĐỎ] Thất bại! Nếu đang ở Bước 4 (PR), vui lòng kéo Jira về In Progress, sửa trên nhánh cũ và push lại."
            script {
                if (env.CHANGE_ID) {
                    withCredentials([usernamePassword(
                        credentialsId: env.GITEA_CRED_ID,
                        usernameVariable: 'GITEA_USER',
                        passwordVariable: 'GITEA_TOKEN'
                    )]) {
                        sh '''
                            PR_HEAD_SHA=$(git rev-parse "refs/remotes/origin/PR-${CHANGE_ID}" 2>/dev/null || git rev-parse HEAD)
                            curl -sS -u "${GITEA_USER}:${GITEA_TOKEN}" -X POST "${GITEA_BASE_URL}/api/v1/repos/${APP_REPO_OWNER}/${APP_REPO_NAME}/statuses/${PR_HEAD_SHA}" -H "Content-Type: application/json" -d "{\\"context\\":\\"jenkins/ci-gate-3\\",\\"description\\":\\"Gate 3 CI FAIL - Xem log tren Jenkins\\",\\"state\\":\\"failure\\",\\"target_url\\":\\"${BUILD_URL}\\"}" >/dev/null 2>&1 || true
                        '''
                    }
                }
            }
        }
    }
}
