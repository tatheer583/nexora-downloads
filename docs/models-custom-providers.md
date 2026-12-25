# Custom provider profiles

HOLD until endpoint, permissions, data recipients, model and billing are reviewed. Use a dedicated key for each approved profile. Check the complete URL before entering credentials. Remote URLs require HTTPS. HTTP is limited to loopback. Do not place secrets in the path. URL user information, query strings and fragments are rejected. Changing an endpoint or provider on a keyed profile requires a separate profile.

Model discovery contacts the configured host. Generation can send system context, a prompt and twelve previous messages. Redirects are refused. The custom adapter does not automatically replay a failed POST. Check the request outcome before retrying.

Desktop can persist keys using supported OS protection. Otherwise keys are session-only. Removing a profile clears its dedicated local key. Ambiguous shared key references require review. Remote keys, provider logs, other processes and backups are separate.
