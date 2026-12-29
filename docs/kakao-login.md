# Minton Log 카카오 로그인 설정

기존 Google 로그인에 쓰는 Supabase 프로젝트를 그대로 사용한다. 별도의 SQL이나 Vercel 환경 변수는 필요 없다.

## 배포 전 설정

1. [Supabase](https://supabase.com/dashboard)에서 프로젝트의 Authentication → Providers → Kakao를 열고 Callback URL을 복사한다. 기본 형식은 `https://<project-ref>.supabase.co/auth/v1/callback`이다.
2. [Kakao Developers](https://developers.kakao.com/console/app)에서 앱을 만들거나 선택하고 카카오 로그인을 활성화한다. REST API 키의 카카오 로그인 Redirect URI에 1번 주소를 그대로 등록한다.
3. 카카오 로그인 동의항목에서 카카오계정 이메일(`account_email`), 닉네임(`profile_nickname`), 프로필 사진(`profile_image`)을 설정한다. 이메일 권한이 없다면 비즈 앱 전환과 권한 신청 요건을 확인한다. 로그인 테스트 시 인증된 이메일을 제공해야 한다.
4. Supabase의 Kakao 제공자 설정에서 Client ID에 REST API 키를, Client Secret에 해당 키의 카카오 로그인용 클라이언트 시크릿을 입력하고 활성화한 뒤 저장한다. 비밀 키는 저장소와 클라이언트 코드에 넣지 않는다.
5. Supabase Authentication → URL Configuration에서 Site URL이 운영 도메인인지 확인한다. Redirect URLs에 기존 Google 로그인에서 사용하는 운영 도메인의 `/auth/callback` 경로와 복귀 경로 쿼리가 허용되어야 한다. 기존 Google 설정은 유지한다.

## 확인

- 카카오 로그인을 취소하면 로그인 화면에서 다시 시도할 수 있다.
- 로그인 전 필터가 있는 분석 페이지로 이동한 경우 인증 후 해당 필터로 돌아온다.
- 카카오에서 제공한 인증 이메일이 기존 계정과 일치하면 Supabase가 로그인 수단을 자동 연결할 수 있다. 다른 이메일은 별도 계정으로 생성될 수 있다. 앱에서 서로 다른 계정의 기록을 병합하지 않는다.
- [Supabase 계정 연결 안내](https://supabase.com/docs/guides/auth/auth-identity-linking)와 [카카오 로그인 설정 안내](https://developers.kakao.com/docs/latest/ko/kakaologin/prerequisite)를 참고한다.

## 로그인 수단 연결과 해제

- Supabase Dashboard의 Authentication 설정에서 **Enable Manual Linking**을 켠다. Google과 Kakao 제공자를 모두 활성화한다.
- Supabase의 Redirect URLs에 운영 도메인의 `/auth/callback?link=google`과 `/auth/callback?link=kakao`도 허용한다. 카카오 개발자 콘솔에는 위의 Supabase Callback URL만 등록한다.
- 닉네임 → 로그인 계정 관리에서 연결하기를 누르고 추가할 계정으로 인증한다. 다른 Minton Log 회원에게 이미 연결된 계정의 데이터는 병합되지 않는다.
- 두 로그인 수단이 모두 연결된 경우에만 하나를 해제할 수 있다. 이 기능은 Minton Log 로그인 연결만 제거한다. Google이나 카카오 계정 자체를 삭제하거나 제공자 측의 권한 동의를 철회하지 않는다.
- 해제한 계정으로 다시 로그인하면 동일한 인증 이메일은 Supabase가 자동으로 다시 연결할 수 있다. 다른 이메일로 로그인하면 별도 회원이 될 수 있다.
- 테스트 계정으로 연결 전후 Supabase 사용자 ID와 기존 기록이 유지되는지, 해제 후 남은 수단으로 로그인할 수 있는지 확인한다.
