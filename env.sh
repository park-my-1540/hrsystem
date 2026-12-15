if [ -d .tools/jdk/Contents/Home ]; then export JAVA_HOME="$PWD/.tools/jdk/Contents/Home"; fi
export PATH="$PWD/.tools/apache-maven-3.9.9/bin:/opt/homebrew/bin:$PATH"
export MAVEN_OPTS="-Dmaven.repo.local=$PWD/.tools/m2"
